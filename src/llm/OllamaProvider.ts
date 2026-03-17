import type { LLMMessage, LLMResponse, LLMConfig } from '../types';
import { BaseProvider } from './BaseProvider';

export class OllamaProvider extends BaseProvider {
  constructor(config: LLMConfig) {
    super(config);
  }

  getName(): string {
    return 'Ollama';
  }

  isConfigured(): boolean {
    // Ollama doesn't require API key for local instances
    return true;
  }

  protected getDefaultApiBase(): string {
    return 'http://localhost:11434/api';
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    const url = `${this.getApiBase()}/chat`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      body: JSON.stringify({
        model: this.config.model || 'llama3',
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        stream: false,
        options: {
          temperature: this.config.temperature,
          num_predict: this.config.maxTokens,
        },
      }),
    });

    const data = await response.json();

    return {
      content: data.message?.content || '',
      usage: {
        promptTokens: data.prompt_eval_count || 0,
        completionTokens: data.eval_count || 0,
        totalTokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
      },
    };
  }
}