import type { TagDefinition, TagCategory, ParsedTagFile } from '../types';

export class TagParser {
  /**
   * Parse a markdown file content into tag definitions
   */
  static parse(markdownContent: string): ParsedTagFile {
    const categories: TagCategory[] = [];
    const allTags: TagDefinition[] = [];

    // Split by headings
    const lines = markdownContent.split('\n');
    let currentCategory: TagCategory | null = null;
    let currentTag: Partial<TagDefinition> | null = null;
    let currentSection: 'description' | 'examples' | 'aliases' | null = null;
    let exampleBuffer: string[] = [];

    const finalizeTag = () => {
      if (currentTag && currentTag.name) {
        const tag: TagDefinition = {
          id: this.generateId(currentTag.name),
          name: currentTag.name,
          description: currentTag.description || '',
          examples: currentTag.examples || [],
          aliases: currentTag.aliases || [],
          category: currentCategory?.name,
        };

        allTags.push(tag);

        if (currentCategory) {
          currentCategory.tags.push(tag);
        }
      }
      currentTag = null;
      currentSection = null;
      exampleBuffer = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();

      // Category heading (##)
      if (line.startsWith('## ')) {
        finalizeTag();
        const categoryName = line.slice(3).trim();
        currentCategory = {
          name: categoryName,
          tags: [],
        };
        categories.push(currentCategory);
        continue;
      }

      // Tag heading (###)
      if (line.startsWith('### ')) {
        finalizeTag();
        const tagName = line.slice(4).trim();
        currentTag = {
          name: tagName,
          examples: [],
          aliases: [],
        };
        continue;
      }

      // Skip if not in a tag section
      if (!currentTag) continue;

      // Description line
      if (trimmedLine.startsWith('- **描述**:')) {
        currentSection = 'description';
        currentTag.description = trimmedLine
          .replace('- **描述**:', '')
          .trim();
        continue;
      }

      // Examples section
      if (trimmedLine.startsWith('- **示例**:')) {
        currentSection = 'examples';
        continue;
      }

      // Aliases line
      if (trimmedLine.startsWith('- **别名**:')) {
        currentSection = 'aliases';
        const aliasesStr = trimmedLine.replace('- **别名**:', '').trim();
        currentTag.aliases = aliasesStr
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);
        continue;
      }

      // Example item
      if (currentSection === 'examples' && trimmedLine.startsWith('- "')) {
        const example = trimmedLine
          .slice(2, trimmedLine.lastIndexOf('"'))
          .trim();
        if (example) {
          currentTag.examples!.push(example);
        }
        continue;
      }

      // Handle indented example items
      if (
        currentSection === 'examples' &&
        line.startsWith('  - "') &&
        trimmedLine.endsWith('"')
      ) {
        const example = trimmedLine.slice(2, -1).trim();
        if (example) {
          currentTag.examples!.push(example);
        }
        continue;
      }
    }

    // Finalize last tag
    finalizeTag();

    return {
      categories,
      allTags,
    };
  }

  /**
   * Generate tag definitions to markdown format
   */
  static generateMarkdown(categories: TagCategory[]): string {
    const lines: string[] = [];

    lines.push('# Auto Tags 定义文件');
    lines.push('');
    lines.push('此文件定义了自动标签插件使用的标签。');
    lines.push('');
    lines.push('## 格式说明');
    lines.push('');
    lines.push('- `##` 开头表示分类');
    lines.push('- `###` 开头表示标签名');
    lines.push('- `- **描述**:` 标签描述');
    lines.push('- `- **示例**:` 示例内容列表');
    lines.push('- `- **别名**:` 逗号分隔的别名列表');
    lines.push('');

    for (const category of categories) {
      lines.push(`## ${category.name}`);
      lines.push('');

      for (const tag of category.tags) {
        lines.push(`### ${tag.name}`);
        lines.push(`- **描述**: ${tag.description}`);

        if (tag.examples.length > 0) {
          lines.push('- **示例**:');
          for (const example of tag.examples) {
            lines.push(`  - "${example}"`);
          }
        }

        if (tag.aliases.length > 0) {
          lines.push(`- **别名**: ${tag.aliases.join(', ')}`);
        }

        lines.push('');
      }
    }

    return lines.join('\n');
  }

  /**
   * Generate unique ID for a tag
   */
  private static generateId(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Extract existing tags from vault notes
   */
  static extractTagsFromNotes(notesContent: string[]): Map<string, number> {
    const tagCounts = new Map<string, number>();

    // Regex to match #tag patterns and frontmatter tags
    const tagRegex = /#([a-zA-Z\u4e00-\u9fa5][\w\u4e00-\u9fa5-]*)/g;

    for (const content of notesContent) {
      // Match inline tags
      const matches = content.matchAll(tagRegex);
      for (const match of matches) {
        const tag = match[1];
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    return tagCounts;
  }
}