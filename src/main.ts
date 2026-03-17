import {
  Plugin,
  TFile,
  Notice,
  Menu,
  MenuItem,
  WorkspaceLeaf,
} from 'obsidian';
import type { AutoTagsSettings, TagCategory } from './types';
import { DEFAULT_SETTINGS } from './types';
import { TagManager } from './core';
import { LLMFactory } from './llm';
import {
  ScannerService,
  SingleFileService,
  AutoTagService,
  FirstRunService,
} from './services';
import { AutoTagsSettingTab } from './ui/settings/AutoTagsSettingTab';
import {
  TagPreviewModal,
  FirstRunModal,
  ScanProgressModal,
} from './ui/modals';
import type { LLMProviderInterface } from './types/llm';

export default class AutoTagsPlugin extends Plugin {
  settings: AutoTagsSettings;
  private tagManager: TagManager;
  private llmProvider: LLMProviderInterface;
  private scannerService: ScannerService;
  private singleFileService: SingleFileService;
  private autoTagService: AutoTagService;
  private firstRunService: FirstRunService;

  async onload() {
    await this.loadSettings();

    // Initialize tag manager
    this.tagManager = new TagManager(
      this.app,
      this,
      this.settings.tagDefinitionFile
    );

    // Initialize LLM provider
    this.updateLLMProvider();

    // Initialize services
    this.initializeServices();

    // Add settings tab
    this.addSettingTab(
      new AutoTagsSettingTab(
        this.app,
        this,
        this.settings,
        this.saveSettings.bind(this)
      )
    );

    // Add commands
    this.addCommands();

    // Add file menu items
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        if (file instanceof TFile && file.extension === 'md') {
          menu.addItem((item: MenuItem) => {
            item
              .setTitle('Auto Tags: 添加标签')
              .setIcon('tag')
              .onClick(() => this.processSingleFile(file));
          });

          menu.addItem((item: MenuItem) => {
            item
              .setTitle('Auto Tags: 仅获取建议')
              .setIcon('search')
              .onClick(() => this.getSuggestionsOnly(file));
          });
        }
      })
    );

    // Run first-time setup if needed
    this.app.workspace.onLayoutReady(() => {
      this.runFirstTimeSetupIfNeeded();
    });
  }

  onunload() {
    this.autoTagService?.stopWatching();
  }

  async loadSettings() {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }

  async saveSettings() {
    await this.saveData(this.settings);

    // Update services with new settings
    this.updateLLMProvider();
    this.initializeServices();
  }

  /**
   * Initialize services
   */
  private initializeServices() {
    this.scannerService = new ScannerService(
      this.app,
      this,
      this.settings,
      this.tagManager,
      this.llmProvider
    );

    this.singleFileService = new SingleFileService(
      this.app,
      this,
      this.settings,
      this.tagManager,
      this.llmProvider
    );

    this.autoTagService = new AutoTagService(
      this.app,
      this,
      this.settings,
      this.tagManager,
      this.llmProvider
    );

    if (this.settings.autoProcessNewNotes) {
      this.autoTagService.startWatching();
    }
  }

  /**
   * Update LLM provider based on settings
   */
  private updateLLMProvider() {
    this.llmProvider = LLMFactory.createProvider(this.settings.llm);
  }

  /**
   * Add plugin commands
   */
  private addCommands() {
    // Process current file
    this.addCommand({
      id: 'process-current-file',
      name: '为当前文件添加标签',
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        if (file && file.extension === 'md') {
          if (!checking) {
            this.processSingleFile(file);
          }
          return true;
        }
        return false;
      },
    });

    // Scan entire vault
    this.addCommand({
      id: 'scan-vault',
      name: '扫描整个 Vault',
      callback: () => {
        this.scanEntireVault();
      },
    });

    // Edit tag definitions
    this.addCommand({
      id: 'edit-tag-definitions',
      name: '编辑标签定义',
      callback: async () => {
        const file = this.app.vault.getAbstractFileByPath(
          this.settings.tagDefinitionFile
        );
        if (file instanceof TFile) {
          await this.app.workspace.openLinkText(file.path, '', true);
        } else {
          // Create the file
          await this.tagManager.loadTags();
          const newFile = this.app.vault.getAbstractFileByPath(
            this.settings.tagDefinitionFile
          );
          if (newFile instanceof TFile) {
            await this.app.workspace.openLinkText(newFile.path, '', true);
          }
        }
      },
    });

    // Rescan tags
    this.addCommand({
      id: 'rescan-existing-tags',
      name: '重新扫描现有标签',
      callback: () => {
        this.rescanTags();
      },
    });
  }

  /**
   * Process a single file
   */
  private async processSingleFile(file: TFile) {
    if (!this.llmProvider.isConfigured()) {
      new Notice('请先配置 LLM 提供者');
      return;
    }

    new Notice('正在分析文件...');

    try {
      const result = await this.singleFileService.getSuggestions(file);

      if (!result.success) {
        new Notice(`处理失败: ${result.error}`);
        return;
      }

      if (!result.tags || result.tags.length === 0) {
        new Notice('没有找到合适的标签');
        return;
      }

      if (this.settings.showPreviewBeforeApply) {
        // Show preview modal
        const noteInfo = await new (await import('./core/NoteProcessor')).NoteProcessor(
          this.app,
          this.llmProvider,
          this.settings
        ).getNoteInfo(file);

        const modal = new TagPreviewModal(
          this.app,
          result.tags,
          noteInfo.existingTags
        );

        const previewResult = await modal.showAndGetResult();

        if (previewResult.accept && previewResult.tags.length > 0) {
          await this.singleFileService.applyTags(file, previewResult.tags);
          new Notice(`已添加标签: ${previewResult.tags.join(', ')}`);
        } else {
          new Notice('已跳过');
        }
      } else {
        // Apply directly
        const tags = result.tags
          .filter((t) => t.confidence >= this.settings.minConfidence)
          .slice(0, this.settings.maxTagsPerNote)
          .map((t) => t.tag);

        await this.singleFileService.applyTags(file, tags);
        new Notice(`已添加标签: ${tags.join(', ')}`);
      }
    } catch (error) {
      new Notice(`处理失败: ${error}`);
      console.error('Failed to process file:', error);
    }
  }

  /**
   * Get suggestions only (without applying)
   */
  private async getSuggestionsOnly(file: TFile) {
    if (!this.llmProvider.isConfigured()) {
      new Notice('请先配置 LLM 提供者');
      return;
    }

    new Notice('正在分析文件...');

    try {
      const result = await this.singleFileService.getSuggestions(file);

      if (!result.success) {
        new Notice(`处理失败: ${result.error}`);
        return;
      }

      if (!result.tags || result.tags.length === 0) {
        new Notice('没有找到合适的标签');
        return;
      }

      // Show preview modal without apply option
      const modal = new TagPreviewModal(this.app, result.tags, []);
      await modal.showAndGetResult();
    } catch (error) {
      new Notice(`处理失败: ${error}`);
      console.error('Failed to get suggestions:', error);
    }
  }

  /**
   * Scan entire vault
   */
  private async scanEntireVault() {
    if (!this.llmProvider.isConfigured()) {
      new Notice('请先配置 LLM 提供者');
      return;
    }

    const modal = new ScanProgressModal(this.app, {
      total: 0,
      processed: 0,
      current: '',
      errors: [],
      results: [],
    });

    modal.open();

    modal.setOnCancel(() => {
      this.scannerService.cancel();
    });

    try {
      const results = await this.scannerService.scanVault({}, (progress) => {
        modal.updateProgress(progress);
      });

      const successCount = results.filter((r) => r.success).length;
      const errorCount = results.filter((r) => !r.success).length;

      modal.close();
      new Notice(
        `扫描完成: ${successCount} 个文件成功, ${errorCount} 个失败`
      );
    } catch (error) {
      modal.close();
      new Notice(`扫描失败: ${error}`);
      console.error('Scan failed:', error);
    }
  }

  /**
   * Rescan existing tags
   */
  async rescanTags() {
    new Notice('正在扫描现有标签...');

    try {
      const tagCounts = await this.tagManager.scanExistingTags();

      // Generate categories from scanned tags
      const categories: TagCategory[] = [
        {
          name: '已存在的标签',
          tags: Array.from(tagCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => ({
              id: name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-'),
              name,
              description: `使用 ${count} 次`,
              examples: [],
              aliases: [],
              category: '已存在的标签',
            })),
        },
      ];

      // Save to tag file
      await this.tagManager.saveTags(categories);

      new Notice(`已扫描到 ${tagCounts.size} 个标签`);
    } catch (error) {
      new Notice(`扫描失败: ${error}`);
      console.error('Rescan failed:', error);
    }
  }

  /**
   * Run first-time setup if needed
   */
  private async runFirstTimeSetupIfNeeded() {
    if (!this.firstRunService) {
      this.firstRunService = new FirstRunService(
        this.app,
        this,
        this.settings,
        this.tagManager
      );
    }

    if (this.firstRunService.isFirstRun()) {
      try {
        const { existingTags, suggestedTags } =
          await this.firstRunService.runFirstTimeSetup();

        const modal = new FirstRunModal(
          this.app,
          suggestedTags,
          existingTags
        );

        const accepted = await modal.showAndGetResult();

        if (accepted) {
          await this.firstRunService.completeFirstRun(suggestedTags);
        } else {
          await this.firstRunService.skipFirstRun();
        }
      } catch (error) {
        console.error('First run setup failed:', error);
        // Skip first run on error
        await this.firstRunService.skipFirstRun();
      }
    }
  }
}