import type { LLMMessage, LLMResponse, LLMConfig } from '../types';
import { BaseProvider } from './BaseProvider';

export class ClaudeProvider extends BaseProvider {
  constructor(config: LLMConfig) {
    super(config);
  }

  getName(): string {
    return 'Claude';
  }

  isConfigured(): boolean {
    return !!this.config.apiKey;
  }

  protected getDefaultApiBase(): string {
    return 'https://api.anthropic.com/v1';
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    if (!this.isConfigured()) {
      throw new Error('Claude API key is not configured');
    }

    // Extract system message
    const systemMessage = messages.find((m) => m.role === 'system');
    const otherMessages = messages.filter((m) => m.role !== 'system');

    const url = `${this.getApiBase()}/messages`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'x-api-key': this.config.apiKey!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.config.model || 'claude-3-haiku-20240307',
        max_tokens: this.config.maxTokens,
        system: systemMessage?.content,
        messages: otherMessages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      }),
    });

    const data = await response.json();

    return {
      content: data.content?.[0]?.text || '',
      usage: {
        promptTokens: data.usage?.input_tokens || 0,
        completionTokens: data.usage?.output_tokens || 0,
        totalTokens:
          (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
    };
  }
}