import type { App, Plugin, EventRef } from 'obsidian';
import { TFile } from 'obsidian';
import type { AutoTagsSettings, TagDefinition } from '../types';
import { TagManager } from '../core/TagManager';
import type { LLMProviderInterface } from '../types/llm';
import { NoteProcessor } from '../core/NoteProcessor';

export class AutoTagService {
  private app: App;
  private plugin: Plugin;
  private settings: AutoTagsSettings;
  private tagManager: TagManager;
  private llmProvider: LLMProviderInterface;
  private noteProcessor: NoteProcessor;
  private eventRef: EventRef | null = null;

  constructor(
    app: App,
    plugin: Plugin,
    settings: AutoTagsSettings,
    tagManager: TagManager,
    llmProvider: LLMProviderInterface
  ) {
    this.app = app;
    this.plugin = plugin;
    this.settings = settings;
    this.tagManager = tagManager;
    this.llmProvider = llmProvider;
    this.noteProcessor = new NoteProcessor(app, llmProvider, settings);
  }

  /**
   * Start watching for new/modified files
   */
  startWatching(): void {
    if (!this.settings.autoProcessNewNotes) {
      return;
    }

    this.eventRef = this.app.vault.on('create', async (file) => {
      if (file instanceof TFile && file.extension === 'md') {
        // Wait a bit for the file to be fully written
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // Check if file should be excluded
        if (this.shouldExcludeFile(file.path)) {
          return;
        }

        try {
          await this.processFile(file);
        } catch (error) {
          console.error('Auto-tag failed for', file.path, error);
        }
      }
    });
  }

  /**
   * Stop watching for new files
   */
  stopWatching(): void {
    if (this.eventRef) {
      this.app.vault.offref(this.eventRef);
      this.eventRef = null;
    }
  }

  /**
   * Update settings
   */
  updateSettings(settings: AutoTagsSettings): void {
    this.settings = settings;
    this.noteProcessor = new NoteProcessor(
      this.app,
      this.llmProvider,
      settings
    );

    if (settings.autoProcessNewNotes && !this.eventRef) {
      this.startWatching();
    } else if (!settings.autoProcessNewNotes && this.eventRef) {
      this.stopWatching();
    }
  }

  /**
   * Process a single file
   */
  private async processFile(file: TFile): Promise<void> {
    // Load tags
    const { allTags } = await this.tagManager.loadTags();

    // Process file
    const result = await this.noteProcessor.processFile(file, allTags);

    if (result.success && result.tags && result.tags.length > 0) {
      console.log(`Auto-tagged ${file.path} with`, result.tags.map(t => t.tag));
    }
  }

  /**
   * Check if file should be excluded
   */
  private shouldExcludeFile(path: string): boolean {
    for (const pattern of this.settings.excludePaths) {
      if (this.matchPattern(path, pattern)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Simple pattern matching
   */
  private matchPattern(path: string, pattern: string): boolean {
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