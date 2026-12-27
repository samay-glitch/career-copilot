# Career Copilot

An AI-powered career and internship management SaaS built with a modular TypeScript monorepo (`frontend/` and `backend/`).

> **Current Status:** Phase 4 complete (`v0.5.0`). Full-stack authentication, Resume Intelligence (PDF/DOCX), Job Description Intelligence (explainable matching), and the AI-Powered Career Assistant (Gemini provider abstraction, AI resume review, bullet-point assistant, job-specific tailoring, skill-gap analysis, personalized learning roadmaps, conversational career chat, and usage quotas) are implemented and tested.

## Implemented Features (Phases 1–4)

- **Authentication & Sessions:** Registration, login, logout (single device & all devices), JWT access tokens (in-memory on frontend), and opaque refresh-token rotation stored as SHA-256 hashes in MongoDB.
- **Resume Intelligence:** Multipart PDF/DOCX upload (5 MB max, extension + MIME + magic-byte validation), private local storage, deterministic text extraction (`pdf-parse` & `mammoth`), structured parsing, manual editing, primary resume management, and safe file deletion.
- **Job Description Intelligence:** Save and edit job descriptions, deterministic requirement extraction, explainable 0–100 resume-to-job compatibility scoring, historical match analyses, and job status tracking.
- **AI-Powered Career Assistant (Gemini):** Modular `AIProvider` interface with `@google/genai`, Zod-validated structured JSON outputs, AI resume review & history, bullet-point assistant, job-specific resume tailoring, skill-gap analysis, task-tracked learning roadmaps, user-scoped conversational career chat, and per-user daily AI usage quotas.
- **Security Controls:** `bcrypt` password hashing, Zod 4 validation, `helmet` headers, explicit `CORS_ORIGIN` allowlist with credentials, `Origin`/`Referer` CSRF protection on cookie endpoints, per-user ownership enforcement across all resources, backend-only AI keys, and `express-rate-limit`.

## Planned Features

1. Full internship and job application tracker
2. Interview and deadline tracking

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Zustand, Lucide React, Axios
- **Backend:** Node.js 22, Express.js, TypeScript, MongoDB, Mongoose 9, Zod 4, bcrypt 6, jsonwebtoken, cookie-parser, express-rate-limit, Helmet, CORS, Morgan
- **Testing:** Vitest, Supertest, `mongodb-memory-server`

## Installation

Prerequisites:
- Node.js `>= 20.19.0` and npm `>= 10`
- Local MongoDB instance (e.g., MongoDB Community Server on `mongodb://127.0.0.1:27017`) or MongoDB Atlas URI

```bash
npm install
```

## Environment Setup

Copy the example environment files for both workspaces:

```bash
cp frontend/.env.example frontend/.env
cp backend/.env.example backend/.env
```

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL` — Backend API base URL (default: `http://localhost:5000/api/v1`)

### Backend (`backend/.env`)
- `NODE_ENV` — `development` | `production` | `test` (default: `development`)
- `PORT` — Server port (default: `5000`)
- `CORS_ORIGIN` — Comma-separated allowed origins (default: `http://localhost:5173`)
- `MONGODB_URI` — MongoDB connection string (required for auth & user persistence)
- `JWT_ACCESS_SECRET` — Strong random secret (`>= 32` characters)
- `JWT_ACCESS_EXPIRES_IN` — Access token TTL (default: `15m`)
- `REFRESH_TOKEN_TTL_DAYS` — Refresh token & cookie TTL in days (default: `7`)
- `COOKIE_SAME_SITE` — `lax` | `strict` | `none` (default: `lax`)
- `COOKIE_SECURE` — Optional override (`true` by default in `production`)
- `BCRYPT_SALT_ROUNDS` — Bcrypt work factor (default: `12`)
- `AUTH_RATE_LIMIT_MAX` — Max requests per 15 min on `/login` & `/register` (default: `20`)
- `REFRESH_RATE_LIMIT_MAX` — Max requests per 15 min on `/refresh` (default: `60`)
- `RESUME_RATE_LIMIT_MAX` — Max resume uploads per 15 min (default: `30`)
- `RESUME_STORAGE_DIR` — Private directory for uploaded resumes (default: `./storage/resumes`)
- `RESUME_MAX_FILE_SIZE_BYTES` — Max upload size in bytes (default: `5242880` / 5 MB)
- `GEMINI_API_KEY` — Gemini API key from Google AI Studio (backend-only; set in `backend/.env`, never commit `.env` or expose in `frontend/`). Copy `backend/.env.example` (`GEMINI_API_KEY=your_gemini_api_key_here`) and replace with your key. Leave blank to run deterministic features only.
- `GEMINI_MODEL` — Gemini model ID (default: `gemini-2.5-flash`)
- `AI_REQUEST_TIMEOUT_MS` — Provider timeout in ms (default: `25000`)
- `AI_DAILY_USER_LIMIT` — Per-user daily AI request cap (default: `30`)
- `AI_RATE_LIMIT_MAX` — Max AI requests per 15 min (default: `15`)

## Development & Testing Commands

Run from the repository root:

```bash
# Run both frontend and backend in parallel
npm run dev

# Run individually
npm run dev:frontend
npm run dev:backend

# Type-check both workspaces
npm run typecheck

# Build both workspaces for production
npm run build

# Run backend authentication integration tests (uses mongodb-memory-server)
npm run test:backend
```

## API Endpoints (`/api/v1`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Backend & MongoDB connectivity status |
| `POST` | `/auth/register` | Public | Register user, issue access token & refresh cookie |
| `POST` | `/auth/login` | Public | Authenticate user, issue access token & refresh cookie |
| `POST` | `/auth/refresh` | Refresh Cookie | Rotate refresh token & issue new access token |
| `POST` | `/auth/logout` | Refresh Cookie | Revoke current refresh session & clear cookie |
| `POST` | `/auth/logout-all` | Bearer JWT | Revoke all active refresh sessions for user |
| `GET` | `/auth/me` | Bearer JWT | Retrieve current user's safe profile |
| `PATCH` | `/auth/me` | Bearer JWT | Update allowed profile fields |
| `POST` | `/resumes` | Bearer JWT | Upload PDF/DOCX resume & run deterministic extraction |
| `GET` | `/resumes` | Bearer JWT | List current user's uploaded resumes |
| `GET` | `/resumes/:id` | Bearer JWT | Retrieve resume details & extracted text preview |
| `GET` | `/resumes/:id/analysis` | Bearer JWT | Retrieve parsed resume analysis |
| `PATCH` | `/resumes/:id/analysis` | Bearer JWT | Manually update parsed resume sections |
| `PATCH` | `/resumes/:id/primary` | Bearer JWT | Set a resume as the user's primary resume |
| `DELETE` | `/resumes/:id` | Bearer JWT | Delete a resume and its private stored file |
| `POST` | `/jobs` | Bearer JWT | Create job description & extract requirements |
| `GET` | `/jobs` | Bearer JWT | List saved jobs (supports `status` & `search`) |
| `GET` | `/jobs/:id` | Bearer JWT | Retrieve job details & extracted requirements |
| `PATCH` | `/jobs/:id` | Bearer JWT | Update job details (re-parses if description changes) |
| `PATCH` | `/jobs/:id/status` | Bearer JWT | Update job tracking status |
| `DELETE` | `/jobs/:id` | Bearer JWT | Delete saved job & associated analyses |
| `POST` | `/jobs/:id/analyze` | Bearer JWT | Analyze selected resume against job |
| `GET` | `/jobs/:id/analyses` | Bearer JWT | Retrieve historical analyses for a job |
| `GET` | `/analyses/:id` | Bearer JWT | Retrieve a specific analysis report |
| `POST` | `/ai/resumes/:resumeId/analyze` | Bearer JWT | Run AI resume review & store history |
| `GET` | `/ai/resumes/:resumeId/analyses` | Bearer JWT | List AI review history for a resume |
| `GET` | `/ai/resume-analyses/:id` | Bearer JWT | Retrieve a specific AI resume review |
| `POST` | `/ai/bullets/generate` | Bearer JWT | Generate grounded bullet alternatives |
| `GET` | `/ai/bullets/history` | Bearer JWT | List recent bullet generations |
| `PATCH` | `/ai/bullets/:id/select` | Bearer JWT | Save selected bullet alternative |
| `POST` | `/ai/jobs/:jobId/tailor` | Bearer JWT | Generate job-specific resume tailoring |
| `GET` | `/ai/jobs/:jobId/tailor-history` | Bearer JWT | List tailoring history for a job |
| `POST` | `/ai/jobs/:jobId/skill-gap` | Bearer JWT | Run AI-enhanced skill-gap analysis |
| `POST` | `/ai/conversations` | Bearer JWT | Create career assistant conversation |
| `GET` | `/ai/conversations` | Bearer JWT | List user's conversations |
| `GET` | `/ai/conversations/:id` | Bearer JWT | Get conversation & messages |
| `POST` | `/ai/conversations/:id/messages` | Bearer JWT | Send message with scoped user context |
| `DELETE` | `/ai/conversations/:id` | Bearer JWT | Delete conversation |
| `GET` | `/ai/usage` | Bearer JWT | Retrieve daily AI usage & quota status |
| `POST` | `/roadmaps` | Bearer JWT | Generate personalized learning roadmap |
| `GET` | `/roadmaps` | Bearer JWT | List user's learning roadmaps |
| `GET` | `/roadmaps/:id` | Bearer JWT | Get roadmap details |
| `PATCH` | `/roadmaps/:id` | Bearer JWT | Update roadmap metadata/stages |
| `PATCH` | `/roadmaps/:id/progress` | Bearer JWT | Toggle task completion & progress |
| `DELETE` | `/roadmaps/:id` | Bearer JWT | Delete learning roadmap |
