export type LLMProvider = 'openai' | 'claude' | 'ollama' | 'openai-compatible';

export interface LLMConfig {
  provider: LLMProvider;
  apiKey?: string;
  apiBase?: string;
  model?: string;
  temperature: number;
  maxTokens: number;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface LLMProviderInterface {
  chat(messages: LLMMessage[]): Promise<LLMResponse>;
  getName(): string;
  isConfigured(): boolean;
}

export interface TaggingRequest {
  noteContent: string;
  noteTitle: string;
  availableTags: TagDefinition[];
  maxTags: number;
  minConfidence: number;
}

export interface TaggingResponse {
  tags: TagSuggestion[];
}

import type { TagDefinition, TagSuggestion } from './tag';