import type { ZodType } from 'zod';

export interface TokenUsage {
  promptTokens?: number;
  candidateTokens?: number;
  totalTokens?: number;
}

export interface StructuredGenerationParams<T> {
  systemInstruction: string;
  prompt: string;
  schema: ZodType<T>;
  maxOutputTokens?: number;
}

export interface TextGenerationParams {
  systemInstruction: string;
  prompt: string;
  maxOutputTokens?: number;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  isAvailable(): boolean;
  generateStructured<T>(
    params: StructuredGenerationParams<T>,
  ): Promise<{ data: T; tokenUsage?: TokenUsage }>;
  generateText(
    params: TextGenerationParams,
  ): Promise<{ text: string; tokenUsage?: TokenUsage }>;
}
