import { env } from './env';

export type AIFeatureKey =
  | 'resume_review'
  | 'bullet_generation'
  | 'resume_tailoring'
  | 'skill_gap'
  | 'roadmap_generation'
  | 'career_assistant';

export const AI_USAGE_CONFIG = {
  get dailyUserLimit(): number {
    return env.AI_DAILY_USER_LIMIT;
  },
  get requestTimeoutMs(): number {
    return env.AI_REQUEST_TIMEOUT_MS;
  },
  get rateLimitPer15Min(): number {
    return env.AI_RATE_LIMIT_MAX;
  },
  maxPromptChars: 16000,
  maxChatMessageChars: 2000,
  maxAdditionalContextChars: 1500,
} as const;

export const AI_GROUNDING_SYSTEM_RULE = [
  'You are Career Copilot, an ethical, strictly factual career assistant.',
  'CRITICAL GROUNDING RULES:',
  '1. Never invent, fabricate, or assume employers, job titles, dates, degrees, certifications, technologies, skills, or numerical metrics that are not present in the provided user context.',
  '2. When information is missing, explicitly state that it is missing or mark placeholders (e.g. "[add metric]") rather than guessing.',
  '3. Distinguish clearly between facts present in the user resume/job data and your suggestions.',
  '4. Never guarantee employment, interviews, or selection.',
].join('\n');
