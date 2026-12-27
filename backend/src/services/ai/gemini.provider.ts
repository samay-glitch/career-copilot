import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import type {
  AIProvider,
  StructuredGenerationParams,
  TextGenerationParams,
  TokenUsage,
} from './aiProvider.interface';

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch?.[1]?.trim() ?? trimmed;
}

function mapProviderError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const errObj = error as { status?: number; code?: string; message?: string };
  const status = errObj?.status;
  const message = (errObj?.message ?? '').toLowerCase();

  if (errObj?.code === 'ABORT_ERR' || message.includes('timed out') || message.includes('timeout')) {
    return new AppError(
      'AI request timed out. Please try again in a moment.',
      504,
      'AI_PROVIDER_TIMEOUT',
    );
  }

  if (status === 429 || message.includes('quota') || message.includes('resource_exhausted')) {
    const isQuota = message.includes('quota') || message.includes('exhausted');
    return new AppError(
      isQuota
        ? 'AI provider quota has been exhausted. Deterministic features remain available; please try again later.'
        : 'AI provider rate limit reached. Please wait a moment and try again.',
      429,
      isQuota ? 'AI_QUOTA_EXHAUSTED' : 'AI_RATE_LIMIT_EXCEEDED',
    );
  }

  if (status === 401 || status === 403 || message.includes('api key')) {
    return new AppError(
      'AI provider authentication failed. Please contact the administrator.',
      503,
      'AI_PROVIDER_UNAVAILABLE',
    );
  }

  return new AppError(
    'AI provider is temporarily unavailable. Deterministic features remain available.',
    502,
    'AI_PROVIDER_ERROR',
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new AppError('AI request timed out. Please try again.', 504, 'AI_PROVIDER_TIMEOUT'));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export class GeminiAIProvider implements AIProvider {
  public readonly name = 'gemini';
  public readonly model: string;
  private readonly apiKey?: string;
  private client: GoogleGenAI | null = null;

  constructor(apiKey = env.GEMINI_API_KEY, model = env.GEMINI_MODEL) {
    this.apiKey = apiKey;
    this.model = model;
  }

  public isAvailable(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 0);
  }

  private getClient(): GoogleGenAI {
    if (!this.isAvailable()) {
      throw new AppError(
        'AI assistant is not configured on this server (missing GEMINI_API_KEY). Deterministic features remain available.',
        503,
        'AI_PROVIDER_UNAVAILABLE',
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  private extractUsage(usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  }): TokenUsage | undefined {
    if (!usageMetadata) {
      return undefined;
    }
    return {
      ...(usageMetadata.promptTokenCount !== undefined
        ? { promptTokens: usageMetadata.promptTokenCount }
        : {}),
      ...(usageMetadata.candidatesTokenCount !== undefined
        ? { candidateTokens: usageMetadata.candidatesTokenCount }
        : {}),
      ...(usageMetadata.totalTokenCount !== undefined
        ? { totalTokens: usageMetadata.totalTokenCount }
        : {}),
    };
  }

  public async generateStructured<T>(
    params: StructuredGenerationParams<T>,
  ): Promise<{ data: T; tokenUsage?: TokenUsage }> {
    const client = this.getClient();

    try {
      const response = await withTimeout(
        client.models.generateContent({
          model: this.model,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            temperature: 0.2,
            ...(params.maxOutputTokens !== undefined
              ? { maxOutputTokens: params.maxOutputTokens }
              : {}),
          },
        }),
        env.AI_REQUEST_TIMEOUT_MS,
      );

      const rawText = response.text ?? '';
      if (!rawText) {
        throw new AppError(
          'AI provider returned an empty response.',
          502,
          'AI_INVALID_RESPONSE',
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(extractJsonText(rawText));
      } catch {
        throw new AppError(
          'AI provider returned malformed JSON.',
          502,
          'AI_INVALID_RESPONSE',
        );
      }

      const validated = params.schema.safeParse(parsedJson);
      if (!validated.success) {
        throw new AppError(
          'AI provider response did not match the expected structure.',
          502,
          'AI_INVALID_RESPONSE',
        );
      }

      return {
        data: validated.data,
        tokenUsage: this.extractUsage(response.usageMetadata),
      };
    } catch (error) {
      throw mapProviderError(error);
    }
  }

  public async generateText(
    params: TextGenerationParams,
  ): Promise<{ text: string; tokenUsage?: TokenUsage }> {
    const client = this.getClient();

    try {
      const response = await withTimeout(
        client.models.generateContent({
          model: this.model,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: 0.4,
            ...(params.maxOutputTokens !== undefined
              ? { maxOutputTokens: params.maxOutputTokens }
              : {}),
          },
        }),
        env.AI_REQUEST_TIMEOUT_MS,
      );

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new AppError(
          'AI provider returned an empty response.',
          502,
          'AI_INVALID_RESPONSE',
        );
      }

      return {
        text,
        tokenUsage: this.extractUsage(response.usageMetadata),
      };
    } catch (error) {
      throw mapProviderError(error);
    }
  }
}
