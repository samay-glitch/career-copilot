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

### `Resume`
- `userId` (indexed ref to `User`), `originalFileName`, `storedFileName` (server-generated UUID + ext), `fileType` (`pdf` | `docx`), `mimeType`, `fileSize`, `storageKey` (`select: false`, never returned in API responses), `extractedText`, `parsedData`, `parsingStatus`, `parsingError`, `isPrimary`, `createdAt`, `updatedAt`.
- Indexes: `{ userId: 1, createdAt: -1 }` and `{ userId: 1, isPrimary: 1 }`.
- Every `/api/v1/resumes/*` query scopes by `{ _id, userId }` so users can never read, edit, or delete another user's resume.

## Resume Intelligence Pipeline (Phase 2)

1. **Upload Validation (`middleware/upload.ts`):** `multer.memoryStorage()` enforces a 5 MB file limit, extension/MIME checks, and magic-byte validation (`%PDF-` for PDF, `PK\x03\x04` ZIP signature for DOCX) before writing anything to disk.
2. **Text Extraction (`services/textExtraction.service.ts`):** Extracts normalized text using `pdf-parse` (PDF) and `mammoth` (DOCX), rejecting empty or corrupted documents with `422`.
3. **Deterministic Parsing (`services/resumeParser.service.ts`):** Uses heading-based section detection, regex patterns, and a categorized skill dictionary to populate `personalInfo`, `education`, `experience`, `projects`, `skills`, and `confidence`. Unmatched fields are left empty rather than invented.
4. **Private Storage (`services/storage.service.ts`):** Saves files under `RESUME_STORAGE_DIR` (outside `frontend/`) using UUID filenames and path-traversal checks. Modularized so it can be swapped for S3/GCS later.

## Job Description Intelligence & Matching (Phase 3)

1. **Shared Skill Normalization (`utils/skills.ts`):** Canonical skill dictionary and alias mapping (`JS` → `JavaScript`, `TS` → `TypeScript`, `Postgres` → `PostgreSQL`, etc.) shared across resume parsing, job parsing, and matching.
2. **Job Parsing (`services/jobParser.service.ts`):** Extracts required vs. preferred skills, categorized tech stack, qualifications, experience requirements, responsibilities, and keywords from pasted job descriptions.
3. **Explainable Matching Engine (`config/scoring.ts`, `services/matching.service.ts`):**
   - Configurable weights: Required Skills (`40%`), Preferred Skills (`15%`), Experience Relevance (`20%`), Education & Qualifications (`15%`), Keyword Relevance (`10%`).
   - Produces a `0–100` score with per-dimension explanations, matched/missing skills, qualification/experience comparisons, factual recommendations, and an explicit deterministic-estimate disclaimer.
4. **Historical Analyses (`models/JobAnalysis.ts`):** Every `POST /api/v1/jobs/:id/analyze` verifies ownership of both the job and the selected resume, and stores a timestamped snapshot so users can compare results across multiple resumes over time.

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

## AI Career Assistant Architecture (Phase 4)

- **Provider Abstraction (`services/ai/aiProvider.interface.ts`, `providerRegistry.ts`):** Defines a provider-agnostic `AIProvider` interface (`generateStructured`, `generateText`, `isAvailable`). `GeminiAIProvider` (`services/ai/gemini.provider.ts`) uses `@google/genai` on the backend only, enforces `AI_REQUEST_TIMEOUT_MS`, validates JSON outputs with Zod, and maps rate-limit, quota, timeout, and malformed-response errors to structured `AppError` codes.
- **Usage Controls (`services/ai/aiUsage.service.ts`, `models/AIUsage.ts`):** Enforces per-user daily limits (`AI_DAILY_USER_LIMIT`), in-flight duplicate-request locks (`409 DUPLICATE_AI_REQUEST`), and `express-rate-limit` (`AI_RATE_LIMIT_MAX`). When Gemini is unavailable or quota is exhausted, deterministic resume parsing and job matching continue working without degradation.
- **Factual Grounding:** System instructions prohibit inventing metrics, skills, or experience. AI tailoring and skill-gap features consume deterministic match results as their factual baseline and never automatically overwrite parsed resume data.
