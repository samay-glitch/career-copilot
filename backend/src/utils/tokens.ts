import crypto from 'node:crypto';
import jwt, { JsonWebTokenError, type SignOptions, TokenExpiredError } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './AppError';

export interface AccessTokenPayload {
  sub: string;
  type: 'access';
}

export function signAccessToken(userId: string): string {
  const payload: AccessTokenPayload = {
    sub: userId,
    type: 'access',
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      decoded.type !== 'access' ||
      typeof decoded.sub !== 'string' ||
      decoded.sub.length === 0
    ) {
      throw new AppError('Invalid access token.', 401, 'INVALID_TOKEN');
    }

    return {
      sub: decoded.sub,
      type: 'access',
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof TokenExpiredError) {
      throw new AppError('Access token has expired.', 401, 'TOKEN_EXPIRED');
    }
    if (error instanceof JsonWebTokenError) {
      throw new AppError('Invalid access token.', 401, 'INVALID_TOKEN');
    }
    throw new AppError('Authentication failed.', 401, 'UNAUTHORIZED');
  }
}

export function generateOpaqueRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}
