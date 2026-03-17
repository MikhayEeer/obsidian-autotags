import type { App, TFile, Plugin } from 'obsidian';
import type { AutoTagsSettings, TagDefinition, TagSuggestion } from '../types';
import { NoteProcessor } from '../core/NoteProcessor';
import { TagManager } from '../core/TagManager';
import type { LLMProviderInterface } from '../types/llm';

export interface ProcessResult {
  success: boolean;
  tags?: TagSuggestion[];
  applied?: boolean;
  error?: string;
}

export class SingleFileService {
  private app: App;
  private plugin: Plugin;
  private settings: AutoTagsSettings;
  private tagManager: TagManager;
  private llmProvider: LLMProviderInterface;
  private noteProcessor: NoteProcessor;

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
   * Get tag suggestions for a file without applying them
   */
  async getSuggestions(file: TFile): Promise<ProcessResult> {
    try {
      // Load tags
      const { allTags } = await this.tagManager.loadTags();

      // Get note info
      const noteInfo = await this.noteProcessor.getNoteInfo(file);

      // Get suggestions
      const suggestions = await this.noteProcessor.suggestTags(
        noteInfo,
        allTags
      );

      return {
        success: true,
        tags: suggestions,
        applied: false,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Apply tags to a file
   */
  async applyTags(
    file: TFile,
    tags: string[],
    preserveExisting?: boolean
  ): Promise<ProcessResult> {
    try {
      await this.noteProcessor.applyTags(
        file,
        tags,
        preserveExisting ?? this.settings.preserveExistingTags
      );

      return {
        success: true,
        applied: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Process a file with preview (if enabled)
   */
  async processWithPreview(file: TFile): Promise<ProcessResult> {
    // Get suggestions first
    const suggestionsResult = await this.getSuggestions(file);

    if (!suggestionsResult.success) {
      return suggestionsResult;
    }

    // If preview is enabled, return suggestions without applying
    if (this.settings.showPreviewBeforeApply) {
      return suggestionsResult;
    }

    // Otherwise, apply directly
    const tags = suggestionsResult.tags!
      .filter((t) => t.confidence >= this.settings.minConfidence)
      .slice(0, this.settings.maxTagsPerNote)
      .map((t) => t.tag);

    return this.applyTags(file, tags);
  }
}