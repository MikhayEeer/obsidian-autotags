import type { LLMMessage, LLMResponse, LLMConfig } from '../types';
import { BaseProvider } from './BaseProvider';

export class OpenAICompatibleProvider extends BaseProvider {
  private providerName: string;

  constructor(config: LLMConfig, providerName: string = 'OpenAI Compatible') {
    super(config);
    this.providerName = providerName;
  }

  getName(): string {
    return this.providerName;
  }

  isConfigured(): boolean {
    // For some compatible APIs, API key might be optional
    return !!this.config.apiBase;
  }

  protected getDefaultApiBase(): string {
    return '';
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    if (!this.config.apiBase) {
      throw new Error('API base URL is not configured');
    }

    const url = `${this.getApiBase()}/chat/completions`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Add API key if available
    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: this.config.model || 'default',
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `API request failed: ${response.status} ${response.statusText} - ${errorText}`
      );
    }

    const data = await response.json();

    return {
      content: data.choices?.[0]?.message?.content || '',
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
    };
  }
}