import type { LLMConfig } from './llm';

export interface AutoTagsSettings {
  llm: LLMConfig;
  tagDefinitionFile: string;
  tagCacheFile: string;
  preserveExistingTags: boolean;
  maxTagsPerNote: number;
  minConfidence: number;
  autoProcessNewNotes: boolean;
  showPreviewBeforeApply: boolean;
  excludePaths: string[];
  firstRunComplete: boolean;
}

export const DEFAULT_SETTINGS: AutoTagsSettings = {
  llm: {
    provider: 'openai',
    apiKey: '',
    apiBase: '',
    model: 'gpt-4o-mini',
    temperature: 0.3,
    maxTokens: 1000,
  },
  tagDefinitionFile: 'autotags-tags.md',
  tagCacheFile: '.autotags-cache.json',
  preserveExistingTags: true,
  maxTagsPerNote: 5,
  minConfidence: 0.7,
  autoProcessNewNotes: false,
  showPreviewBeforeApply: true,
  excludePaths: [],
  firstRunComplete: false,
};