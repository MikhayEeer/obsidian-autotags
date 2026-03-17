import type { LLMConfig, LLMProviderInterface } from '../types';
import { OpenAIProvider } from './OpenAIProvider';
import { ClaudeProvider } from './ClaudeProvider';
import { OllamaProvider } from './OllamaProvider';
import { OpenAICompatibleProvider } from './OpenAICompatibleProvider';

export type ProviderType = 'openai' | 'claude' | 'ollama' | 'openai-compatible';

export class LLMFactory {
  static createProvider(config: LLMConfig): LLMProviderInterface {
    switch (config.provider) {
      case 'openai':
        return new OpenAIProvider(config);

      case 'claude':
        return new ClaudeProvider(config);

      case 'ollama':
        return new OllamaProvider(config);

      case 'openai-compatible':
        return new OpenAICompatibleProvider(config);

      default:
        throw new Error(`Unknown provider: ${config.provider}`);
    }
  }

  static getProviderDefaults(
    provider: ProviderType
  ): Partial<LLMConfig> {
    switch (provider) {
      case 'openai':
        return {
          apiBase: 'https://api.openai.com/v1',
          model: 'gpt-4o-mini',
        };

      case 'claude':
        return {
          apiBase: 'https://api.anthropic.com/v1',
          model: 'claude-3-haiku-20240307',
        };

      case 'ollama':
        return {
          apiBase: 'http://localhost:11434/api',
          model: 'llama3',
        };

      case 'openai-compatible':
        return {
          apiBase: '',
          model: '',
        };

      default:
        return {};
    }
  }

  static getAvailableProviders(): { value: ProviderType; label: string }[] {
    return [
      { value: 'openai', label: 'OpenAI' },
      { value: 'claude', label: 'Claude (Anthropic)' },
      { value: 'ollama', label: 'Ollama (本地)' },
      { value: 'openai-compatible', label: 'OpenAI 兼容接口' },
    ];
  }
}