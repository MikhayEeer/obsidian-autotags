import type { LLMMessage, LLMResponse, LLMConfig } from '../types';
import { BaseProvider } from './BaseProvider';

export class OpenAIProvider extends BaseProvider {
  constructor(config: LLMConfig) {
    super(config);
  }

  getName(): string {
    return 'OpenAI';
  }

  isConfigured(): boolean {
    return !!this.config.apiKey;
  }

  protected getDefaultApiBase(): string {
    return 'https://api.openai.com/v1';
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    if (!this.isConfigured()) {
      throw new Error('OpenAI API key is not configured');
    }

    const url = `${this.getApiBase()}/chat/completions`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model || 'gpt-4o-mini',
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      }),
    });

    const data = await response.json();

    return {
      content: data.choices[0]?.message?.content || '',
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
    };
  }
}