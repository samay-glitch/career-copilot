# Career Copilot

An AI-powered career and internship management SaaS built with a modular TypeScript monorepo (`frontend/` and `backend/`).

> **Current Status:** Phase 1 complete (`v0.2.0`). Full-stack authentication and user management (registration, login, JWT access tokens, opaque refresh-token rotation with reuse detection, HttpOnly cookies, protected routes, and profile management) are implemented and tested alongside the responsive dashboard shell. Resume analysis, job matching, and Gemini AI workflows are planned for upcoming milestones.

## Implemented Features (Phase 1)

- **Authentication & Sessions:** Registration, login, logout (single device & all devices), JWT access tokens (in-memory on frontend), and opaque refresh-token rotation stored as SHA-256 hashes in MongoDB.
- **Security Controls:** `bcrypt` password hashing, Zod 4 request/env validation, `helmet` headers, explicit `CORS_ORIGIN` allowlist with credentials, `Origin`/`Referer` CSRF protection on cookie endpoints, and `express-rate-limit` on auth/refresh routes.
- **Profile Management:** Authenticated `GET /api/v1/auth/me` and `PATCH /api/v1/auth/me` persisted in MongoDB.
- **Frontend Shell & Guards:** Protected routes, public-only auth routes (`/login`, `/register`), automatic session restoration on reload via `/auth/refresh`, single-flight Axios 401 refresh & retry, multi-tab logout sync via `BroadcastChannel`, light/dark theme persistence, and responsive layout.

## Planned Features

1. Resume PDF/DOCX upload and parsing
2. Resume intelligence and skill extraction
3. Job description matching and ATS scoring
4. Gemini-powered contextual resume analysis
5. Resume bullet point improvement assistant
6. Internship and job application tracking
7. Interview and deadline tracking
8. Skill gap identification and personalized learning roadmaps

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
