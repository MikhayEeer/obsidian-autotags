import { App, Modal, Setting, Notice } from 'obsidian';
import type { TagCategory, TagDefinition } from '../../types';

export class FirstRunModal extends Modal {
  private suggestedCategories: TagCategory[];
  private existingTags: Map<string, number>;
  private result: boolean = false;
  private resolve: ((accepted: boolean) => void) | null = null;

  constructor(
    app: App,
    suggestedCategories: TagCategory[],
    existingTags: Map<string, number>
  ) {
    super(app);
    this.suggestedCategories = suggestedCategories;
    this.existingTags = existingTags;
  }

  onOpen() {
    const { contentEl } = this;

    contentEl.createEl('h1', { text: '欢迎使用 Auto Tags!' });

    contentEl.createEl('p', {
      text: '这个插件会自动为你的笔记添加标签。让我先了解一下你的标签使用习惯。',
    });

    // Show existing tags info
    if (this.existingTags.size > 0) {
      contentEl.createEl('h3', { text: '发现现有标签' });

      const tagInfo = contentEl.createDiv({ cls: 'autotags-tag-info' });
      tagInfo.createEl('p', {
        text: `在你的 Vault 中发现了 ${this.existingTags.size} 个不同的标签。`,
      });

      // Show top 10 tags by usage
      const sortedTags = Array.from(this.existingTags.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

      const tagsContainer = tagInfo.createDiv({
        cls: 'autotags-top-tags',
      });

      for (const [tag, count] of sortedTags) {
        tagsContainer.createSpan({
          text: `#${tag} (${count})`,
          cls: 'autotags-tag-badge',
        });
      }
    }

    // Show tag categories
    contentEl.createEl('h3', { text: '标签分类' });

    const categoriesContainer = contentEl.createDiv({
      cls: 'autotags-categories-container',
    });

    for (const category of this.suggestedCategories) {
      new Setting(categoriesContainer)
        .setName(category.name)
        .setDesc(`${category.tags.length} 个标签`);
    }

    contentEl.createEl('p', {
      text: '你可以在插件设置中编辑标签定义文件来自定义标签列表。',
    });

    // Buttons
    const buttonContainer = contentEl.createDiv({
      cls: 'autotags-button-container',
    });

    new Setting(buttonContainer)
      .addButton((btn) => {
        btn.setButtonText('开始使用')
          .setCta()
          .onClick(() => {
            this.result = true;
            this.close();
          });
      })
      .addButton((btn) => {
        btn.setButtonText('使用默认标签').onClick(() => {
          this.result = false;
          this.close();
        });
      });
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();

    if (this.resolve) {
      this.resolve(this.result);
    }
  }

  /**
   * Show the modal and wait for result
   */
  async showAndGetResult(): Promise<boolean> {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.open();
    });
  }
}