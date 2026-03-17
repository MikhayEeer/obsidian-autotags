import type { LLMMessage, LLMResponse, LLMProviderInterface, LLMConfig } from '../types';

export abstract class BaseProvider implements LLMProviderInterface {
  protected config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  abstract chat(messages: LLMMessage[]): Promise<LLMResponse>;
  abstract getName(): string;
  abstract isConfigured(): boolean;

  /**
   * Get the API base URL
   */
  protected getApiBase(): string {
    return this.config.apiBase || this.getDefaultApiBase();
  }

  /**
   * Get default API base URL for the provider
   */
  protected abstract getDefaultApiBase(): string;

  /**
   * Make an HTTP request
   */
  protected async makeRequest(
    url: string,
    options: RequestInit
  ): Promise<Response> {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `API request failed: ${response.status} ${response.statusText} - ${errorText}`
      );
    }

    return response;
  }
}