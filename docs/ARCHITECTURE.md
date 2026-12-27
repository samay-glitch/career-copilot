# Career Copilot — Architecture

## Overview

Career Copilot is an npm-workspaces monorepo with a strict separation between the React SPA (`frontend/`) and the Express REST API (`backend/`).

## Frontend Responsibilities

- **Application Shell (`layouts/`, `components/layout/`):** Responsive sidebar, sticky top navigation, theme switcher, and authenticated `UserMenu` (displaying user name/email and sign-out actions).
- **Auth State & Session Restoration (`stores/useAuthStore.ts`):**
  - Stores `user` and short-lived `accessToken` **only in memory** (never in `localStorage` or `sessionStorage`).
  - Restores sessions on app load via `initializeAuth()` calling `POST /api/v1/auth/refresh` with `withCredentials: true` and deduplicating concurrent initialization calls.
  - Synchronizes logout across browser tabs via `BroadcastChannel('career-copilot-auth')`.
- **API Client & Refresh Interceptor (`services/apiClient.ts`):**
  - Attaches `Authorization: Bearer <accessToken>` to outgoing requests.
  - On `401`, executes a single-flight `POST /api/v1/auth/refresh` (preventing concurrent refresh storms), retries the original request once, and clears auth state if refresh fails.
- **Route Guards (`components/auth/`):** `ProtectedRoute` and `PublicOnlyRoute` prevent rendering protected pages before initialization finishes and preserve intended destinations on redirect.

## Backend Responsibilities

- **Configuration (`config/env.ts`, `config/database.ts`):** Validates environment variables with Zod 4 at startup and manages MongoDB connections via Mongoose 9.
- **HTTP Pipeline (`app.ts`, `middleware/`):**
  - `helmet()` security headers
  - Origin-checked `cors({ credentials: true })`
  - `cookie-parser` for reading HttpOnly refresh cookies
  - `express-rate-limit` on `/auth/login`, `/auth/register`, and `/auth/refresh`
  - `csrfOriginCheck` on cookie-authenticated endpoints (`/refresh`, `/logout`, `/logout-all`)
  - Centralized `errorHandler` mapping `AppError`, `ZodError`, MongoDB duplicate keys (`11000`), and Mongoose validation errors to consistent JSON envelopes.

## Database Schemas (`backend/src/models/`)

### `User`
- `name` (trimmed, 2–100 chars), `email` (trimmed, lowercase, unique index), `passwordHash` (`select: false`, bcrypt 6).
- `profile`: `{ headline?, university?, degree?, graduationYear?, profilePicture? }`.
- `isEmailVerified` (default `false`), `isActive` (default `true`), `createdAt`, `updatedAt`.
- `toSafeUser()` strips `passwordHash` and normalizes API output. `PATCH /api/v1/auth/me` uses a `.strict()` Zod schema and field allowlist so privileged fields (`isActive`, `isEmailVerified`, `passwordHash`) cannot be modified.

### `RefreshToken`
- `userId` (indexed ref to `User`), `familyId` (UUID string, indexed), `tokenHash` (SHA-256 hex, unique index), `expiresAt` (TTL index `expireAfterSeconds: 0`), `revokedAt` (nullable), `replacedByTokenId` (nullable ref), `userAgent`, `ipAddress`, `createdAt`.
- Raw opaque refresh tokens (48 random bytes, `base64url`) are never persisted in MongoDB.

## Token Lifecycle & Rotation

1. **Access Token:** Short-lived HS256 JWT (`15m` default) containing `{ sub: userId, type: 'access' }`. Verified by `authenticate` middleware, which also checks `user.isActive`.
2. **Refresh Token Rotation:**
   - Every `POST /api/v1/auth/refresh` hashes the incoming cookie token, validates it is active and unexpired, creates a replacement token in the same `familyId`, and atomically revokes the previous token using `findOneAndUpdate({ _id, revokedAt: null }, ...)`.
   - **Standalone MongoDB Compatibility:** Using single-document atomic `findOneAndUpdate` avoids requiring a MongoDB replica set for multi-document transactions during local development while still preventing concurrent rotation races.
   - **Reuse Detection:** If a previously revoked refresh token is presented again (either sequentially or via a lost race), all active tokens in that `familyId` are immediately revoked and `401 REFRESH_TOKEN_REUSED` is returned.

## Cookie & CSRF Security Design

- Refresh cookie (`cc_refresh_token`) is configured with `httpOnly: true`, `secure: true` in production (`NODE_ENV=production`), `sameSite: 'lax'` (configurable via `COOKIE_SAME_SITE`), `path: '/api/v1/auth'`, and `maxAge` matching `REFRESH_TOKEN_TTL_DAYS`.
- `csrfOriginCheck` verifies `Origin` (or `Referer` fallback) against `CORS_ORIGIN` on cookie-authenticated POST routes.
- **Production Deployment Notes:**
  - Serve frontend and backend over HTTPS.
  - For same-site deployments (e.g., `app.example.com` and `api.example.com`), `COOKIE_SAME_SITE=lax` and `COOKIE_SECURE=true` are recommended.
  - For cross-site deployments, set `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`, and configure `CORS_ORIGIN` to the exact frontend origin(s).

## Future AI Integration Architecture

- All Gemini API calls will live strictly inside `backend/src/services/ai/` behind `authenticate` middleware so API keys remain server-side and all AI outputs are validated with Zod before persistence.
