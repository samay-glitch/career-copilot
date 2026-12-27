import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';

function createRateLimitResponse(message: string) {
  return {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message,
    },
  };
}

export function createAuthRateLimiter(maxRequests = env.AUTH_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitResponse(
      'Too many authentication attempts. Please try again later.',
    ),
  });
}

export function createRefreshRateLimiter(maxRequests = env.REFRESH_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitResponse(
      'Too many token refresh requests. Please try again later.',
    ),
  });
}

export function createResumeRateLimiter(maxRequests = env.RESUME_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitResponse(
      'Too many resume requests. Please try again later.',
    ),
  });
}

export function createAIRateLimiter(maxRequests = env.AI_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitResponse(
      'Too many AI requests. Please wait a moment and try again.',
    ),
  });
}
