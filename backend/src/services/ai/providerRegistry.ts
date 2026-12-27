import type { AIProvider } from './aiProvider.interface';
import { GeminiAIProvider } from './gemini.provider';

let overrideProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (overrideProvider) {
    return overrideProvider;
  }
  return new GeminiAIProvider();
}

export function setAIProviderForTesting(provider: AIProvider | null): void {
  overrideProvider = provider;
}
