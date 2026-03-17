import type { App, Plugin } from 'obsidian';
import type { AutoTagsSettings, TagCategory } from '../types';
import { TagManager } from '../core/TagManager';

export class FirstRunService {
  private app: App;
  private plugin: Plugin;
  private settings: AutoTagsSettings;
  private tagManager: TagManager;

  constructor(
    app: App,
    plugin: Plugin,
    settings: AutoTagsSettings,
    tagManager: TagManager
  ) {
    this.app = app;
    this.plugin = plugin;
    this.settings = settings;
    this.tagManager = tagManager;
  }

  /**
   * Check if this is the first run
   */
  isFirstRun(): boolean {
    return !this.settings.firstRunComplete;
  }

  /**
   * Run first-time setup
   */
  async runFirstTimeSetup(): Promise<{
    existingTags: Map<string, number>;
    suggestedTags: TagCategory[];
  }> {
    // Scan existing tags from vault
    const existingTags = await this.tagManager.scanExistingTags();

    // Generate suggested tags from existing tags
    const suggestedTags = this.generateSuggestedCategories(existingTags);

    return {
      existingTags,
      suggestedTags,
    };
  }

  /**
   * Complete first run setup
   */
  async completeFirstRun(categories: TagCategory[]): Promise<void> {
    // Save the tag definitions
    await this.tagManager.saveTags(categories);

    // Mark first run as complete
    this.settings.firstRunComplete = true;

    // Save settings
    if ((this.plugin as any).saveSettings) {
      await (this.plugin as any).saveSettings();
    }
  }

  /**
   * Generate suggested categories from scanned tags
   */
  private generateSuggestedCategories(
    tagCounts: Map<string, number>
  ): TagCategory[] {
    // Default categories
    const defaultCategories: TagCategory[] = [
      {
        name: '工作相关',
        tags: [],
      },
      {
        name: '学习成长',
        tags: [],
      },
      {
        name: '生活日常',
        tags: [],
      },
      {
        name: '项目管理',
        tags: [],
      },
      {
        name: '其他',
        tags: [],
      },
    ];

    // Convert scanned tags to tag definitions
    const scannedTags: TagCategory = {
      name: '已存在的标签',
      tags: [],
    };

    for (const [name, count] of tagCounts) {
      scannedTags.tags.push({
        id: name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-'),
        name,
        description: `从现有笔记中导入 (使用${count}次)`,
        examples: [],
        aliases: [],
        category: '已存在的标签',
      });
    }

    // Sort by usage count
    scannedTags.tags.sort((a, b) => {
      const countA = parseInt(a.description.match(/使用(\d+)次/)?.[1] || '0');
      const countB = parseInt(b.description.match(/使用(\d+)次/)?.[1] || '0');
      return countB - countA;
    });

    // Add scanned tags to result
    if (scannedTags.tags.length > 0) {
      defaultCategories.push(scannedTags);
    }

    return defaultCategories;
  }

  /**
   * Skip first run (use default tags)
   */
  async skipFirstRun(): Promise<void> {
    // Load default tags
    await this.tagManager.loadTags();

    // Mark as complete
    this.settings.firstRunComplete = true;

    // Save settings
    if ((this.plugin as any).saveSettings) {
      await (this.plugin as any).saveSettings();
    }
  }
}