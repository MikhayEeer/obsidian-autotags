import type { App, TFile } from 'obsidian';
import type { TagDefinition, TagSuggestion, NoteInfo, NoteProcessResult, AutoTagsSettings } from '../types';
import { FrontmatterHandler } from './FrontmatterHandler';
import type { LLMProviderInterface } from '../types/llm';

export class NoteProcessor {
  private app: App;
  private llmProvider: LLMProviderInterface;
  private settings: AutoTagsSettings;

  constructor(
    app: App,
    llmProvider: LLMProviderInterface,
    settings: AutoTagsSettings
  ) {
    this.app = app;
    this.llmProvider = llmProvider;
    this.settings = settings;
  }

  /**
   * Get note information from a file
   */
  async getNoteInfo(file: TFile): Promise<NoteInfo> {
    const content = await this.app.vault.read(file);
    const cache = this.app.metadataCache.getFileCache(file);

    const frontmatter = cache?.frontmatter || null;
    const existingTags = FrontmatterHandler.extractTags(content);

    // Get title from frontmatter or filename
    let title = file.basename;
    if (frontmatter?.title) {
      title = frontmatter.title;
    } else if (frontmatter?.aliases && Array.isArray(frontmatter.aliases)) {
      title = frontmatter.aliases[0] || title;
    }

    return {
      file,
      title,
      content,
      frontmatter,
      existingTags,
      hasFrontmatter: FrontmatterHandler.hasFrontmatter(content),
    };
  }

  /**
   * Process a single note and get tag suggestions
   */
  async suggestTags(
    noteInfo: NoteInfo,
    availableTags: TagDefinition[]
  ): Promise<TagSuggestion[]> {
    if (!this.llmProvider.isConfigured()) {
      throw new Error('LLM provider is not configured');
    }

    // Build the prompt
    const systemPrompt = this.buildSystemPrompt(availableTags);
    const userPrompt = this.buildUserPrompt(noteInfo);

    try {
      const response = await this.llmProvider.chat([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      return this.parseResponse(response.content);
    } catch (error) {
      console.error('Failed to get tag suggestions:', error);
      throw error;
    }
  }

  /**
   * Apply tags to a note
   */
  async applyTags(
    file: TFile,
    tags: string[],
    preserveExisting: boolean = this.settings.preserveExistingTags
  ): Promise<void> {
    const content = await this.app.vault.read(file);
    const updatedContent = FrontmatterHandler.updateTags(
      content,
      tags,
      preserveExisting
    );

    await this.app.vault.modify(file, updatedContent);
  }

  /**
   * Process a single file end-to-end
   */
  async processFile(
    file: TFile,
    availableTags: TagDefinition[],
    options: {
      dryRun?: boolean;
      preserveExisting?: boolean;
    } = {}
  ): Promise<NoteProcessResult> {
    try {
      const noteInfo = await this.getNoteInfo(file);

      // Check if file should be skipped
      if (this.shouldSkipFile(file)) {
        return {
          file,
          success: false,
          skipped: true,
          skipReason: 'File matches exclude pattern',
        };
      }

      // Get tag suggestions
      const suggestions = await this.suggestTags(noteInfo, availableTags);

      // Filter by confidence
      const filteredSuggestions = suggestions.filter(
        (s) => s.confidence >= this.settings.minConfidence
      );

      // Limit number of tags
      const limitedSuggestions = filteredSuggestions.slice(
        0,
        this.settings.maxTagsPerNote
      );

      const tags = limitedSuggestions.map((s) => s.tag);

      // Apply tags if not dry run
      if (!options.dryRun) {
        await this.applyTags(
          file,
          tags,
          options.preserveExisting ?? this.settings.preserveExistingTags
        );
      }

      return {
        file,
        success: true,
        tags: limitedSuggestions.map((s) => ({
          tag: s.tag,
          confidence: s.confidence,
          reason: s.reason,
        })),
      };
    } catch (error) {
      return {
        file,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Build the system prompt for LLM
   */
  private buildSystemPrompt(availableTags: TagDefinition[]): string {
    const tagDescriptions = availableTags
      .map((tag) => {
        let desc = `- ${tag.name}: ${tag.description}`;
        if (tag.examples.length > 0) {
          desc += `\n  示例: ${tag.examples.map((e) => `"${e}"`).join(', ')}`;
        }
        if (tag.aliases.length > 0) {
          desc += `\n  别名: ${tag.aliases.join(', ')}`;
        }
        return desc;
      })
      .join('\n');

    return `你是一个标签分类助手。你的任务是根据笔记内容，从预定义的标签列表中选择最合适的标签。

## 可用标签列表

${tagDescriptions}

## 输出格式要求

请以JSON格式输出，格式如下：
\`\`\`json
{
  "tags": [
    {
      "tag": "标签名",
      "confidence": 0.95,
      "reason": "选择此标签的原因"
    }
  ]
}
\`\`\`

## 评分标准

- confidence: 0.0-1.0之间，表示对此标签的置信度
- 只有当内容与标签描述或示例高度匹配时才选择
- 最多选择${this.settings.maxTagsPerNote}个标签
- 如果内容与任何标签都不匹配，返回空数组

## 注意事项

1. 仔细分析笔记的主题、内容和上下文
2. 只选择真正相关的标签，不要过度标签化
3. 置信度低于${this.settings.minConfidence}的标签不要包含
4. 按置信度从高到低排序`;
  }

  /**
   * Build the user prompt with note content
   */
  private buildUserPrompt(noteInfo: NoteInfo): string {
    // Truncate content if too long
    const maxLength = 4000;
    let content = noteInfo.content;

    // Remove frontmatter for analysis
    const frontmatterMatch = content.match(/^---\n[\s\S]*?\n---\n?/);
    if (frontmatterMatch) {
      content = content.slice(frontmatterMatch[0].length);
    }

    if (content.length > maxLength) {
      content = content.slice(0, maxLength) + '\n...(内容已截断)';
    }

    const existingTagsStr =
      noteInfo.existingTags.length > 0
        ? `\n\n已有标签: ${noteInfo.existingTags.join(', ')}`
        : '';

    return `请为以下笔记选择合适的标签：

## 笔记标题
${noteInfo.title}

## 笔记内容
${content}${existingTagsStr}

请返回JSON格式的标签建议。`;
  }

  /**
   * Parse LLM response to extract tag suggestions
   */
  private parseResponse(content: string): TagSuggestion[] {
    try {
      // Try to extract JSON from the response
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
      const jsonStr = jsonMatch ? jsonMatch[1] : content;

      const parsed = JSON.parse(jsonStr.trim());

      if (parsed.tags && Array.isArray(parsed.tags)) {
        return parsed.tags.map((t: any) => ({
          tag: t.tag,
          confidence: typeof t.confidence === 'number' ? t.confidence : 0.5,
          reason: t.reason || '',
        }));
      }

      return [];
    } catch (error) {
      console.error('Failed to parse LLM response:', error);
      return [];
    }
  }

  /**
   * Check if file should be skipped based on settings
   */
  private shouldSkipFile(file: TFile): boolean {
    for (const pattern of this.settings.excludePaths) {
      if (this.matchPattern(file.path, pattern)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Simple pattern matching
   */
  private matchPattern(path: string, pattern: string): boolean {
    // Convert glob-like pattern to regex
    const regex = new RegExp(
      '^' +
        pattern
          .replace(/\*/g, '.*')
          .replace(/\?/g, '.')
          .replace(/\[/g, '\\[')
          .replace(/\]/g, '\\]') +
        '$'
    );
    return regex.test(path);
  }
}