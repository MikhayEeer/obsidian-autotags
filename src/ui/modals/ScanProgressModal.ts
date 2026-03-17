import { App, Modal, Setting, Notice } from 'obsidian';
import type { ScanProgress, NoteProcessResult } from '../../types';

export class ScanProgressModal extends Modal {
  private progress: ScanProgress;
  private cancelled: boolean = false;
  private onCancel: (() => void) | null = null;

  constructor(app: App, initialProgress: ScanProgress) {
    super(app);
    this.progress = initialProgress;
  }

  onOpen() {
    this.render();
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }

  private render() {
    const { contentEl } = this;
    contentEl.empty();

    contentEl.createEl('h2', { text: '扫描进度' });

    // Progress bar
    const progressContainer = contentEl.createDiv({
      cls: 'autotags-progress-container',
    });

    const percentage =
      this.progress.total > 0
        ? Math.round((this.progress.processed / this.progress.total) * 100)
        : 0;

    progressContainer.createEl('progress', {
      attr: {
        max: this.progress.total,
        value: this.progress.processed,
      },
    });

    progressContainer.createSpan({
      text: ` ${percentage}% (${this.progress.processed}/${this.progress.total})`,
    });

    // Current file
    if (this.progress.current) {
      contentEl.createEl('p', {
        text: `当前: ${this.progress.current}`,
        cls: 'autotags-current-file',
      });
    }

    // Errors
    if (this.progress.errors.length > 0) {
      const errorsContainer = contentEl.createDiv({
        cls: 'autotags-errors-container',
      });

      errorsContainer.createEl('h4', {
        text: `错误 (${this.progress.errors.length})`,
      });

      const errorsList = errorsContainer.createEl('ul');
      for (const error of this.progress.errors.slice(-5)) {
        errorsList.createEl('li', { text: error });
      }

      if (this.progress.errors.length > 5) {
        errorsList.createEl('li', {
          text: `...还有 ${this.progress.errors.length - 5} 个错误`,
        });
      }
    }

    // Cancel button
    new Setting(contentEl).addButton((btn) => {
      btn.setButtonText('取消')
        .setWarning()
        .onClick(() => {
          this.cancelled = true;
          this.onCancel?.();
          this.close();
        });
    });
  }

  /**
   * Update progress and re-render
   */
  updateProgress(progress: ScanProgress) {
    this.progress = progress;
    // Modal is open if contentEl has content
    if (this.containerEl && this.containerEl.children.length > 0) {
      this.render();
    }
  }

  /**
   * Check if cancelled
   */
  isCancelled(): boolean {
    return this.cancelled;
  }

  /**
   * Set cancel callback
   */
  setOnCancel(callback: () => void) {
    this.onCancel = callback;
  }
}