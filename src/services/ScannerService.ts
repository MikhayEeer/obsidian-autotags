import type { App, TFile, Plugin, Notice } from 'obsidian';
import type { AutoTagsSettings, TagDefinition, NoteProcessResult, ScanProgress, ScanOptions } from '../types';
import { NoteProcessor } from '../core/NoteProcessor';
import { TagManager } from '../core/TagManager';
import type { LLMProviderInterface } from '../types/llm';

export interface ScanProgressCallback {
  (progress: ScanProgress): void;
}

export class ScannerService {
  private app: App;
  private plugin: Plugin;
  private settings: AutoTagsSettings;
  private tagManager: TagManager;
  private llmProvider: LLMProviderInterface;
  private noteProcessor: NoteProcessor;
  private isScanning: boolean = false;
  private shouldCancel: boolean = false;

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
   * Start a full vault scan
   */
  async scanVault(
    options: ScanOptions = {},
    onProgress?: ScanProgressCallback
  ): Promise<NoteProcessResult[]> {
    if (this.isScanning) {
      throw new Error('Scan already in progress');
    }

    this.isScanning = true;
    this.shouldCancel = false;

    const results: NoteProcessResult[] = [];
    const errors: string[] = [];

    try {
      // Get all markdown files
      let files = this.app.vault.getMarkdownFiles();

      // Apply exclude patterns
      files = files.filter((file) => !this.shouldExcludeFile(file.path));

      // Apply include pattern if provided
      if (options.includePattern) {
        const pattern = options.includePattern;
        files = files.filter((file) =>
          this.matchPattern(file.path, pattern)
        );
      }

      // Apply exclude pattern if provided
      if (options.excludePattern) {
        const pattern = options.excludePattern;
        files = files.filter(
          (file) => !this.matchPattern(file.path, pattern)
        );
      }

      // Load tags
      const { allTags } = await this.tagManager.loadTags();

      // Process files
      for (let i = 0; i < files.length; i++) {
        if (this.shouldCancel) {
          break;
        }

        const file = files[i];

        onProgress?.({
          total: files.length,
          processed: i + 1,
          current: file.path,
          errors,
          results,
        });

        try {
          const result = await this.noteProcessor.processFile(
            file,
            allTags,
            options
          );
          results.push(result);

          // Small delay to prevent UI freezing
          await new Promise((resolve) => setTimeout(resolve, 100));
        } catch (error) {
          const errorMsg = `Failed to process ${file.path}: ${
            error instanceof Error ? error.message : String(error)
          }`;
          errors.push(errorMsg);
          results.push({
            file,
            success: false,
            error: errorMsg,
          });
        }
      }

      return results;
    } finally {
      this.isScanning = false;
      this.shouldCancel = false;
    }
  }

  /**
   * Cancel ongoing scan
   */
  cancel(): void {
    this.shouldCancel = true;
  }

  /**
   * Check if scan is in progress
   */
  getIsScanning(): boolean {
    return this.isScanning;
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