import { App, Modal, Setting, Notice } from 'obsidian';
import type { TagSuggestion } from '../../types';

export interface TagPreviewResult {
  accept: boolean;
  tags: string[];
}

export class TagPreviewModal extends Modal {
  private suggestions: TagSuggestion[];
  private existingTags: string[];
  private selectedTags: Set<string>;
  private result: TagPreviewResult | null = null;
  private resolve: ((result: TagPreviewResult) => void) | null = null;

  constructor(
    app: App,
    suggestions: TagSuggestion[],
    existingTags: string[] = []
  ) {
    super(app);
    this.suggestions = suggestions;
    this.existingTags = existingTags;
    this.selectedTags = new Set(suggestions.map((s) => s.tag));
  }

  onOpen() {
    const { contentEl } = this;

    contentEl.createEl('h2', { text: '标签建议预览' });

    // Show existing tags if any
    if (this.existingTags.length > 0) {
      new Setting(contentEl)
        .setName('已有标签')
        .setDesc(this.existingTags.join(', '));
    }

    // Show suggestions
    const suggestionsContainer = contentEl.createDiv({
      cls: 'autotags-suggestions-container',
    });

    suggestionsContainer.createEl('h3', { text: '建议标签' });

    for (const suggestion of this.suggestions) {
      const confidence = Math.round(suggestion.confidence * 100);
      const isSelected = this.selectedTags.has(suggestion.tag);

      new Setting(suggestionsContainer)
        .setName(`#${suggestion.tag}`)
        .setDesc(
          `置信度: ${confidence}%${suggestion.reason ? ` - ${suggestion.reason}` : ''}`
        )
        .addToggle((toggle) => {
          toggle.setValue(isSelected).onChange((value) => {
            if (value) {
              this.selectedTags.add(suggestion.tag);
            } else {
              this.selectedTags.delete(suggestion.tag);
            }
          });
        });
    }

    // Action buttons
    const buttonContainer = contentEl.createDiv({
      cls: 'autotags-button-container',
    });

    new Setting(buttonContainer)
      .addButton((btn) => {
        btn.setButtonText('应用选中的标签')
          .setCta()
          .onClick(() => {
            this.result = {
              accept: true,
              tags: Array.from(this.selectedTags),
            };
            this.close();
          });
      })
      .addButton((btn) => {
        btn.setButtonText('跳过').onClick(() => {
          this.result = {
            accept: false,
            tags: [],
          };
          this.close();
        });
      });
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();

    if (this.resolve) {
      this.resolve(this.result || { accept: false, tags: [] });
    }
  }

  /**
   * Show the modal and wait for result
   */
  async showAndGetResult(): Promise<TagPreviewResult> {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.open();
    });
  }
}