import { App, PluginSettingTab, Setting } from 'obsidian';
import type { AutoTagsSettings } from '../../types';
import { LLMFactory } from '../../llm';

export class AutoTagsSettingTab extends PluginSettingTab {
  private plugin: any;
  private settings: AutoTagsSettings;
  private saveSettings: () => Promise<void>;

  constructor(
    app: App,
    plugin: any,
    settings: AutoTagsSettings,
    saveSettings: () => Promise<void>
  ) {
    super(app, plugin);
    this.plugin = plugin;
    this.settings = settings;
    this.saveSettings = saveSettings;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Auto Tags 设置' });

    // LLM Provider Settings
    containerEl.createEl('h3', { text: 'LLM 提供者设置' });

    new Setting(containerEl)
      .setName('提供者')
      .setDesc('选择 LLM 提供者')
      .addDropdown((dropdown) => {
        dropdown
          .addOptions(
            LLMFactory.getAvailableProviders().reduce(
              (acc, p) => ({ ...acc, [p.value]: p.label }),
              {} as Record<string, string>
            )
          )
          .setValue(this.settings.llm.provider)
          .onChange(async (value) => {
            this.settings.llm.provider = value as any;

            // Apply defaults for new provider
            const defaults = LLMFactory.getProviderDefaults(value as any);
            Object.assign(this.settings.llm, defaults);

            await this.saveSettings();
            this.display(); // Refresh to show provider-specific settings
          });
      });

    // API Key (for OpenAI and Claude)
    if (
      this.settings.llm.provider === 'openai' ||
      this.settings.llm.provider === 'claude'
    ) {
      new Setting(containerEl)
        .setName('API Key')
        .setDesc('输入你的 API Key')
        .addText((text) => {
          text
            .setPlaceholder('sk-...')
            .setValue(this.settings.llm.apiKey || '')
            .onChange(async (value) => {
              this.settings.llm.apiKey = value;
              await this.saveSettings();
            });
          text.inputEl.type = 'password';
        });
    }

    // API Base URL (for all providers)
    new Setting(containerEl)
      .setName('API 基础 URL')
      .setDesc('自定义 API 端点 (可选)')
      .addText((text) => {
        text
          .setPlaceholder('https://api.openai.com/v1')
          .setValue(this.settings.llm.apiBase || '')
          .onChange(async (value) => {
            this.settings.llm.apiBase = value;
            await this.saveSettings();
          });
      });

    // Model selection
    new Setting(containerEl)
      .setName('模型')
      .setDesc('选择或输入模型名称')
      .addText((text) => {
        text
          .setPlaceholder('gpt-4o-mini')
          .setValue(this.settings.llm.model || '')
          .onChange(async (value) => {
            this.settings.llm.model = value;
            await this.saveSettings();
          });
      });

    // Temperature
    new Setting(containerEl)
      .setName('温度')
      .setDesc('生成温度 (0.0-1.0)，较低的值更确定')
      .addSlider((slider) => {
        slider
          .setLimits(0, 1, 0.1)
          .setValue(this.settings.llm.temperature)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.settings.llm.temperature = value;
            await this.saveSettings();
          });
      });

    // Tag Settings
    containerEl.createEl('h3', { text: '标签设置' });

    new Setting(containerEl)
      .setName('标签定义文件')
      .setDesc('存放标签定义的 Markdown 文件路径')
      .addText((text) => {
        text
          .setPlaceholder('autotags-tags.md')
          .setValue(this.settings.tagDefinitionFile)
          .onChange(async (value) => {
            this.settings.tagDefinitionFile = value;
            await this.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName('保留现有标签')
      .setDesc('处理笔记时保留已有的标签')
      .addToggle((toggle) => {
        toggle
          .setValue(this.settings.preserveExistingTags)
          .onChange(async (value) => {
            this.settings.preserveExistingTags = value;
            await this.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName('最大标签数')
      .setDesc('每个笔记最多添加的标签数量')
      .addSlider((slider) => {
        slider
          .setLimits(1, 10, 1)
          .setValue(this.settings.maxTagsPerNote)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.settings.maxTagsPerNote = value;
            await this.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName('最小置信度')
      .setDesc('标签建议的最小置信度阈值')
      .addSlider((slider) => {
        slider
          .setLimits(0, 1, 0.1)
          .setValue(this.settings.minConfidence)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.settings.minConfidence = value;
            await this.saveSettings();
          });
      });

    // Processing Settings
    containerEl.createEl('h3', { text: '处理设置' });

    new Setting(containerEl)
      .setName('应用前预览')
      .setDesc('应用标签前显示预览确认')
      .addToggle((toggle) => {
        toggle
          .setValue(this.settings.showPreviewBeforeApply)
          .onChange(async (value) => {
            this.settings.showPreviewBeforeApply = value;
            await this.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName('自动处理新笔记')
      .setDesc('创建新笔记时自动添加标签')
      .addToggle((toggle) => {
        toggle
          .setValue(this.settings.autoProcessNewNotes)
          .onChange(async (value) => {
            this.settings.autoProcessNewNotes = value;
            await this.saveSettings();
          });
      });

    // Exclude paths
    new Setting(containerEl)
      .setName('排除路径')
      .setDesc('不处理的文件路径模式 (每行一个，支持 * 通配符)')
      .addTextArea((text) => {
        text
          .setPlaceholder('templates/*\narchive/*')
          .setValue(this.settings.excludePaths.join('\n'))
          .onChange(async (value) => {
            this.settings.excludePaths = value
              .split('\n')
              .map((p) => p.trim())
              .filter(Boolean);
            await this.saveSettings();
          });
        text.inputEl.rows = 4;
      });

    // Actions
    containerEl.createEl('h3', { text: '操作' });

    new Setting(containerEl)
      .setName('重新扫描现有标签')
      .setDesc('从 Vault 中扫描所有现有标签并更新标签定义文件')
      .addButton((button) => {
        button.setButtonText('扫描').onClick(async () => {
          // This will be handled by the main plugin
          this.plugin.rescanTags?.();
        });
      });

    new Setting(containerEl)
      .setName('重置首次运行')
      .setDesc('重置首次运行向导，下次启动时将显示')
      .addButton((button) => {
        button.setButtonText('重置').onClick(async () => {
          this.settings.firstRunComplete = false;
          await this.saveSettings();
        });
      });
  }
}