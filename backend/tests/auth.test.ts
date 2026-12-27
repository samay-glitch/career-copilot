import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Configure isolated test environment before importing app/env
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-super-secret-jwt-key-at-least-32-chars';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '7';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.AUTH_RATE_LIMIT_MAX = '100';
process.env.REFRESH_RATE_LIMIT_MAX = '100';

import type { Express } from 'express';
import { createApp } from '../src/app';
import { RefreshTokenModel } from '../src/models/RefreshToken';
import { UserModel } from '../src/models/User';
import { REFRESH_COOKIE_NAME } from '../src/utils/cookies';

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  cookieName: string,
): string | null {
  const headers = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];

  for (const header of headers) {
    if (header.startsWith(`${cookieName}=`)) {
      const valuePart = header.split(';')[0];
      return valuePart.slice(cookieName.length + 1);
    }
  }
  return null;
}

describe('Authentication & User Management API (/api/v1/auth)', () => {
  let mongoServer: MongoMemoryServer;
  let app: Express;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
    await RefreshTokenModel.deleteMany({});
  });

  it('1. registers a new user, hashes password, sets HttpOnly cookie, and returns safe user', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: '  Samay Patel  ',
      email: '  SAMAY@Example.COM ',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe('samay@example.com');
    expect(res.body.data.user.name).toBe('Samay Patel');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.password).toBeUndefined();

    const setCookie = res.headers['set-cookie'];
    const refreshToken = extractCookieValue(setCookie, REFRESH_COOKIE_NAME);
    expect(refreshToken).toBeTruthy();

    const dbUser = await UserModel.findOne({ email: 'samay@example.com' }).select('+passwordHash');
    expect(dbUser).not.toBeNull();
    expect(dbUser?.passwordHash).not.toBe('Password123!');

    const dbToken = await RefreshTokenModel.findOne({ userId: dbUser?._id });
    expect(dbToken).not.toBeNull();
    expect(dbToken?.tokenHash).not.toBe(refreshToken);
  });

  it('2. rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'User One',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'User Two',
      email: 'DUP@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('3. rejects invalid registration data with 400 validation error', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('4. logs in successfully with valid credentials and sets refresh cookie', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'LOGIN@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe('login@example.com');
    expect(extractCookieValue(res.headers['set-cookie'], REFRESH_COOKIE_NAME)).toBeTruthy();
  });

  it('5. returns generic invalid credentials error for incorrect password', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Login User',
      email: 'wrongpw@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'wrongpw@example.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
  });

  it('6. returns the same generic error for nonexistent account login', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
  });

  it('7. rejects protected route without access token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('8. allows protected route with valid access token', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Protected User',
      email: 'protected@example.com',
      password: 'Password123!',
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('protected@example.com');
  });

  it('9. rejects expired access token with TOKEN_EXPIRED', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Expired User',
      email: 'expired@example.com',
      password: 'Password123!',
    });

    const expiredToken = jwt.sign(
      { sub: reg.body.data.user.id, type: 'access' },
      process.env.JWT_ACCESS_SECRET as string,
      { expiresIn: -10, algorithm: 'HS256' },
    );

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('10-12. refreshes access token, rotates refresh token, and rejects old refresh token', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Rotate User',
      email: 'rotate@example.com',
      password: 'Password123!',
    });

    const initialCookie = extractCookieValue(
      reg.headers['set-cookie'],
      REFRESH_COOKIE_NAME,
    );
    expect(initialCookie).toBeTruthy();

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${initialCookie}`);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');

    const rotatedCookie = extractCookieValue(
      refreshRes.headers['set-cookie'],
      REFRESH_COOKIE_NAME,
    );
    expect(rotatedCookie).toBeTruthy();
    expect(rotatedCookie).not.toBe(initialCookie);

    // Old refresh token is now revoked and must be rejected
    const oldReuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${initialCookie}`);

    expect(oldReuseRes.status).toBe(401);
    expect(oldReuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');
  });

  it('13. detects refresh-token reuse and revokes the entire token family', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Reuse User',
      email: 'reuse@example.com',
      password: 'Password123!',
    });

    const token1 = extractCookieValue(reg.headers['set-cookie'], REFRESH_COOKIE_NAME);

    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`);
    const token2 = extractCookieValue(refresh1.headers['set-cookie'], REFRESH_COOKIE_NAME);

    // Attacker replays revoked token1
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Legitimate token2 from the same family must also be revoked now
    const victimRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token2}`);
    expect(victimRes.status).toBe(401);
  });

  it('14. logs out current session and clears refresh cookie', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'Password123!',
    });
    const cookie = extractCookieValue(reg.headers['set-cookie'], REFRESH_COOKIE_NAME);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${cookie}`);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    const clearedCookie = extractCookieValue(
      logoutRes.headers['set-cookie'],
      REFRESH_COOKIE_NAME,
    );
    expect(clearedCookie).toBe('');

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${cookie}`);
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('15. logs out from all devices by revoking all user refresh sessions', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Multi Device User',
      email: 'multidevice@example.com',
      password: 'Password123!',
    });

    const login1 = await request(app).post('/api/v1/auth/login').send({
      email: 'multidevice@example.com',
      password: 'Password123!',
    });
    const login2 = await request(app).post('/api/v1/auth/login').send({
      email: 'multidevice@example.com',
      password: 'Password123!',
    });

    const cookie1 = extractCookieValue(login1.headers['set-cookie'], REFRESH_COOKIE_NAME);
    const cookie2 = extractCookieValue(login2.headers['set-cookie'], REFRESH_COOKIE_NAME);

    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${login1.body.data.accessToken}`);

    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.data.revokedSessions).toBeGreaterThanOrEqual(2);

    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${cookie1}`);
    const refresh2 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${cookie2}`);

    expect(refresh1.status).toBe(401);
    expect(refresh2.status).toBe(401);
  });

  it('16-17. retrieves and updates allowed profile fields', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Profile User',
      email: 'profile@example.com',
      password: 'Password123!',
    });

    const token = reg.body.data.accessToken as string;

    const patchRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Profile Updated',
        headline: 'CS Undergraduate & Full-Stack Intern',
        university: 'State University',
        degree: 'B.S. Computer Science',
        graduationYear: 2027,
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.name).toBe('Profile Updated');
    expect(patchRes.body.data.user.profile).toEqual({
      headline: 'CS Undergraduate & Full-Stack Intern',
      university: 'State University',
      degree: 'B.S. Computer Science',
      graduationYear: 2027,
    });

    const getRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data.user.name).toBe('Profile Updated');
    expect(getRes.body.data.user.profile.university).toBe('State University');
  });

  it('18. rejects attempts to modify protected fields on PATCH /me', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Tamper User',
      email: 'tamper@example.com',
      password: 'Password123!',
    });

    const res = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`)
      .send({
        isActive: false,
        isEmailVerified: true,
        passwordHash: 'hacked',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('19. enforces rate limiting on auth endpoints', async () => {
    const prevMax = process.env.AUTH_RATE_LIMIT_MAX;
    process.env.AUTH_RATE_LIMIT_MAX = '2';

    // Re-import env/app with tight rate limit or test createAuthRateLimiter directly via express
    const express = (await import('express')).default;
    const { createAuthRateLimiter } = await import('../src/middleware/rateLimiter');
    const limitedApp = express();
    limitedApp.post('/limited', createAuthRateLimiter(2), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await request(limitedApp).post('/limited').expect(200);
    await request(limitedApp).post('/limited').expect(200);
    const blocked = await request(limitedApp).post('/limited');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

    process.env.AUTH_RATE_LIMIT_MAX = prevMax;
  });

  it('20. sets HttpOnly, SameSite, and Path attributes on refresh cookie and blocks mismatched CSRF origin', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Cookie User',
      email: 'cookie@example.com',
      password: 'Password123!',
    });

    const setCookieHeader = (reg.headers['set-cookie'] as unknown as string[])[0];
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('Path=/api/v1/auth');
    expect(setCookieHeader).toContain('SameSite=Lax');

    const corsRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil.example.com');

    expect(corsRes.status).toBe(403);
    expect(corsRes.body.error.code).toBe('CORS_ORIGIN_NOT_ALLOWED');

    const csrfRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Referer', 'https://evil.example.com/attack');

    expect(csrfRes.status).toBe(403);
    expect(csrfRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');
  });
});
