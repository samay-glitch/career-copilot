import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

interface ErrorResponseBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    stack?: string;
  };
}

interface MongoDuplicateKeyError extends Error {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    const body: ErrorResponseBody = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        ...(env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const flattened = err.flatten();
    const details =
      Object.keys(flattened.fieldErrors).length > 0
        ? flattened.fieldErrors
        : { form: flattened.formErrors };
    const body: ErrorResponseBody = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details,
      },
    };
    res.status(400).json(body);
    return;
  }

  const mongoErr = err as MongoDuplicateKeyError;
  if (mongoErr.code === 11000) {
    const body: ErrorResponseBody = {
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'A resource with that unique identifier already exists.',
      },
    };
    res.status(409).json(body);
    return;
  }

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    const body: ErrorResponseBody = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data.',
      },
    };
    res.status(400).json(body);
    return;
  }

  console.error('[error]', err.message);

  const body: ErrorResponseBody = {
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected error occurred.'
          : err.message || 'An unexpected error occurred.',
      ...(env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
    },
  };

  res.status(500).json(body);
}
