import type { NextFunction, Request, Response } from 'express';
import { allowedOrigins } from '../config/env';
import { AppError } from '../utils/AppError';

function extractOrigin(urlValue: string): string | null {
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

/**
 * Protects cookie-authenticated state-changing endpoints (/refresh, /logout)
 * against cross-site request forgery by validating Origin / Referer against
 * the explicit CORS_ORIGIN allowlist when present.
 */
export function csrfOriginCheck(req: Request, _res: Response, next: NextFunction): void {
  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && originHeader.length > 0) {
    if (!allowedOrigins.includes(originHeader)) {
      next(new AppError('Request origin is not allowed.', 403, 'CSRF_ORIGIN_MISMATCH'));
      return;
    }
    next();
    return;
  }

  const refererHeader = req.headers.referer;
  if (typeof refererHeader === 'string' && refererHeader.length > 0) {
    const refererOrigin = extractOrigin(refererHeader);
    if (!refererOrigin || !allowedOrigins.includes(refererOrigin)) {
      next(new AppError('Request referer is not allowed.', 403, 'CSRF_ORIGIN_MISMATCH'));
      return;
    }
  }

  next();
}
