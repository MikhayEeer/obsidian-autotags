import type { App, Plugin } from 'obsidian';
import { TFile } from 'obsidian';
import type { TagDefinition, TagCategory, ParsedTagFile } from '../types';
import { TagParser } from './TagParser';

export class TagManager {
  private app: App;
  private plugin: Plugin;
  private tags: TagDefinition[] = [];
  private categories: TagCategory[] = [];
  private tagDefinitionPath: string;

  constructor(app: App, plugin: Plugin, tagDefinitionPath: string) {
    this.app = app;
    this.plugin = plugin;
    this.tagDefinitionPath = tagDefinitionPath;
  }

  /**
   * Load tags from the definition file
   */
  async loadTags(): Promise<ParsedTagFile> {
    const file = this.app.vault.getAbstractFileByPath(this.tagDefinitionPath);

    if (!file || !(file instanceof TFile)) {
      // Create default tag file if it doesn't exist
      await this.createDefaultTagFile();
      return this.loadTags();
    }

    const content = await this.app.vault.read(file);
    const parsed = TagParser.parse(content);

    this.tags = parsed.allTags;
    this.categories = parsed.categories;

    return parsed;
  }

  /**
   * Get all loaded tags
   */
  getTags(): TagDefinition[] {
    return [...this.tags];
  }

  /**
   * Get all categories
   */
  getCategories(): TagCategory[] {
    return [...this.categories];
  }

  /**
   * Find a tag by name or alias
   */
  findTag(name: string): TagDefinition | undefined {
    const lowerName = name.toLowerCase();
    return this.tags.find(
      (tag) =>
        tag.name.toLowerCase() === lowerName ||
        tag.aliases.some((alias) => alias.toLowerCase() === lowerName)
    );
  }

  /**
   * Get tags by category
   */
  getTagsByCategory(categoryName: string): TagDefinition[] {
    const category = this.categories.find((c) => c.name === categoryName);
    return category ? [...category.tags] : [];
  }

  /**
   * Save tags to the definition file
   */
  async saveTags(categories: TagCategory[]): Promise<void> {
    const content = TagParser.generateMarkdown(categories);

    const file = this.app.vault.getAbstractFileByPath(this.tagDefinitionPath);
    if (file && file instanceof TFile) {
      await this.app.vault.modify(file, content);
    } else {
      await this.app.vault.create(this.tagDefinitionPath, content);
    }

    // Reload tags
    await this.loadTags();
  }

  /**
   * Create default tag file
   */
  private async createDefaultTagFile(): Promise<void> {
    const defaultContent = `# Auto Tags 定义文件

此文件定义了自动标签插件使用的标签。

## 格式说明

- \`##\` 开头表示分类
- \`###\` 开头表示标签名
- \`- **描述**:\` 标签描述
- \`- **示例**:\` 示例内容列表
- \`- **别名**:\` 逗号分隔的别名列表

## 工作相关

### work
- **描述**: 工作相关的内容，包括工作任务、项目、会议等
- **示例**:
  - "今天开了一个项目进度会议"
  - "需要完成季度报告"
  - "和团队讨论了新功能的设计方案"
- **别名**: 工作, 职场

### meeting
- **描述**: 会议记录和相关信息
- **示例**:
  - "周一例会讨论了产品发布计划"
  - "参加技术评审会议"
- **别名**: 会议, 例会

## 学习成长

### learning
- **描述**: 学习笔记、课程记录、技能提升相关内容
- **示例**:
  - "学习了TypeScript的高级特性"
  - "观看了系统设计的视频课程"
  - "阅读了《深入理解计算机系统》第三章"
- **别名**: 学习, 笔记

### reading
- **描述**: 读书笔记和阅读相关内容
- **示例**:
  - "读完了《思考，快与慢》"
  - "今天读了关于认知偏差的章节"
- **别名**: 阅读, 读书

## 生活日常

### life
- **描述**: 生活日常记录
- **示例**:
  - "今天天气不错，去公园散步"
  - "周末和家人聚餐"
- **别名**: 生活, 日常

### health
- **描述**: 健康相关的内容，包括运动、饮食、医疗等
- **示例**:
  - "今天跑了5公里"
  - "体检报告显示一切正常"
- **别名**: 健康, 运动

## 项目管理

### project
- **描述**: 项目相关的内容
- **示例**:
  - "obsidian-autotags项目开发进度"
  - "新项目的技术选型"
- **别名**: 项目

### idea
- **描述**: 想法、灵感、创意记录
- **示例**:
  - "突然想到可以开发一个自动标签插件"
  - "对于项目架构有了新的想法"
- **别名**: 想法, 灵感, 创意

## 技术相关

### code
- **描述**: 代码相关的笔记
- **示例**:
  - "修复了一个前端样式问题"
  - "实现了用户登录功能"
- **别名**: 代码, 编程

### debug
- **描述**: 调试、问题解决相关的内容
- **示例**:
  - "发现了一个内存泄漏问题"
  - "解决了数据库连接超时的bug"
- **别名**: 调试, bug, 问题
`;

    // Ensure the file path doesn't start with a slash
    const path = this.tagDefinitionPath.replace(/^\//, '');

    try {
      await this.app.vault.create(path, defaultContent);
    } catch (e) {
      // File might already exist or folder doesn't exist
      console.error('Failed to create default tag file:', e);
    }
  }

  /**
   * Scan all existing tags from the vault
   */
  async scanExistingTags(): Promise<Map<string, number>> {
    const tagCounts = new Map<string, number>();
    const markdownFiles = this.app.vault.getMarkdownFiles();

    for (const file of markdownFiles) {
      try {
        const content = await this.app.vault.read(file);

        // Match #tag patterns
        const tagRegex = /#([a-zA-Z\u4e00-\u9fa5][\w\u4e00-\u9fa5-]*)/g;
        const matches = content.matchAll(tagRegex);

        for (const match of matches) {
          const tag = match[1];
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }

        // Also check frontmatter tags
        const frontmatterMatch = content.match(/^---\n[\s\S]*?\n---/);
        if (frontmatterMatch) {
          const frontmatter = frontmatterMatch[0];
          const tagsMatch = frontmatter.match(/tags:\s*\[([\s\S]*?)\]/);
          if (tagsMatch) {
            const tags = tagsMatch[1]
              .split(',')
              .map((t) => t.trim().replace(/['"]/g, ''))
              .filter(Boolean);
            for (const tag of tags) {
              tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
            }
          }
        }
      } catch (e) {
        console.error(`Failed to read file ${file.path}:`, e);
      }
    }

    return tagCounts;
  }

  /**
   * Generate tag definitions from scanned tags
   */
  generateTagsFromScan(tagCounts: Map<string, number>): TagDefinition[] {
    const tags: TagDefinition[] = [];

    for (const [name, count] of tagCounts) {
      tags.push({
        id: name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-'),
        name,
        description: `自动导入的标签 (使用${count}次)`,
        examples: [],
        aliases: [],
      });
    }

    return tags.sort((a, b) => b.description.localeCompare(a.description));
  }
}