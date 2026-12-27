# VisionCraft

VisionCraft is a creative vision board creation platform where users discover their goals, transform them into visual scenes, collect images, compose interactive vision boards, customize designs, export their creations, and share them publicly or privately.

> **Status:** Core application features, public/private sharing, user settings, and application security work are implemented. Production readiness still depends on deployment configuration and live workflow verification.

---

## Technology Stack

### Frontend

- **React 19** with **Vite** (JavaScript ES6+ modules)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Redux Toolkit** & **React Redux**
- **React Router**
- **Axios** (single centralized client instance)
- **Framer Motion** (with `reducedMotion="user"`)
- **Lucide React**
- **dnd-kit** (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`) — pre-installed for the interactive editor
- **html-to-image** — pre-installed for PNG/JPG exports

### Backend

- **Node.js** (ES modules) & **Express 5**
- **MongoDB** & **Mongoose**
- **Zod** (environment & request validation)
- **JWT** (`jsonwebtoken`) & **bcryptjs** — pre-installed for authentication
- **Cloudinary SDK** — pre-installed for image storage
- **Helmet**, **CORS**, **Morgan**

### Package Management & Infrastructure

- **pnpm** workspaces (`pnpm-workspace.yaml`)
- **MongoDB Atlas** (database)
- **Cloudinary** (media uploads & asset transformations)
- **OpenRouter API** (provider-independent AI text backend)
- **Optional Image Generation Provider** (separate adapter behind `IMAGE_GEN_ENABLED`)
- **Vercel** (frontend hosting) & **Railway** (backend hosting)

---

## Project Structure

```text
VisionCraft/
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/          # Static visual assets
│   │   ├── components/
│   │   │   ├── common/      # Cross-app components (ErrorBoundary)
│   │   │   ├── ui/          # Reusable UI primitives (StatusBadge)
│   │   │   ├── navigation/  # Header and Footer
│   │   │   └── feedback/    # Global notification toasts
│   │   ├── layouts/         # Page shells (MainLayout)
│   │   ├── pages/           # Route-level pages (HomePage, NotFoundPage)
│   │   ├── features/        # Future domain slices (auth, boards, goals, editor, etc.)
│   │   ├── hooks/           # Shared hooks (useNotification)
│   │   ├── services/        # Centralized Axios instance & API modules
│   │   ├── store/           # Redux Toolkit store & slices
│   │   ├── routes/          # React Router route configuration
│   │   ├── utils/           # Pure formatting & helper utilities
│   │   ├── constants/       # App & API constants
│   │   ├── styles/          # Tailwind CSS entry & theme tokens
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js       # Reads VITE_* vars from ../backend/.env
│
├── backend/
│   ├── src/
│   │   ├── config/          # Env validation, DB, Cloudinary, logger
│   │   ├── controllers/     # HTTP request/response orchestration
│   │   ├── services/        # Business logic layer
│   │   ├── models/          # Mongoose schemas (future phases)
│   │   ├── routes/          # Versioned Express routers (/api/v1)
│   │   ├── middleware/      # Logger, Zod validator, 404 & error handlers
│   │   ├── validators/      # Zod request schemas (future phases)
│   │   ├── integrations/    # Vendor-isolated adapters (Cloudinary, AI text, AI image)
│   │   ├── utils/           # ApiError, response envelope helpers, asyncHandler
│   │   ├── constants/       # HTTP status codes & standard messages
│   │   ├── jobs/            # Background tasks (future phases)
│   │   ├── tests/           # Built-in node:test + supertest suites
│   │   ├── app.js           # Express app factory (testable without listen)
│   │   └── server.js        # Entry point with graceful shutdown
│   ├── .env                 # Single consolidated environment file (gitignored)
│   ├── eslint.config.js
│   └── package.json
│
├── .editorconfig
├── .gitignore
├── .prettierrc.json
├── .prettierignore
├── package.json             # Root scripts
├── pnpm-workspace.yaml      # pnpm monorepo definition
├── .agents/rules/           # Auto-discovered engineering, UX, security & QA rules
├── AGENTS.md                # Top-level instructions & rule index for AI agents
└── README.md
```

---

## Module Responsibilities

### Frontend

| Module                                          | Responsibility                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `services/apiClient.js`                         | Single Axios instance configured from `VITE_API_BASE_URL`, request guard, normalized errors, and authentication/refresh interceptors. |
| `services/healthService.js`                     | API health-check module consuming `apiClient` and `API_ENDPOINTS`.                                                                    |
| `store/`                                        | Redux Toolkit store with `app` (API connectivity state) and `notifications` (toast queue) slices; future feature slices mount here.   |
| `routes/AppRoutes.jsx`                          | Central React Router table separating public, authenticated, and shared board routes.                                                 |
| `components/common/ErrorBoundary.jsx`           | Global React render-error fallback.                                                                                                   |
| `components/feedback/NotificationContainer.jsx` | Animated toast notification viewport driven by Redux state.                                                                           |
| `layouts/MainLayout.jsx`                        | Consistent chrome (Header, Footer, main slot) for pages.                                                                              |
| `features/`                                     | Reserved for vertical feature modules in later prompts (auth, discovery, boards, editor, exports, sharing, AI).                       |

### Backend

| Module                       | Responsibility                                                                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config/env.js`              | Always loads `backend/.env` and validates variables via Zod. Allows unconfigured secrets in development/test with explicit warnings; enforces required variables in production. |
| `config/database.js`         | Manages Mongoose lifecycle, connection logging, graceful close, and accurate status reporting.                                                                                  |
| `config/cloudinary.js`       | Initializes Cloudinary SDK only when credentials are present.                                                                                                                   |
| `integrations/ai/`           | Provider-independent interfaces for text AI (OpenRouter) and optional image generation.                                                                                         |
| `utils/apiResponse.js`       | Enforces the standard API success and error JSON envelopes.                                                                                                                     |
| `middleware/validate.js`     | Reusable Zod validation middleware for `params`, `query`, and `body`.                                                                                                           |
| `middleware/errorHandler.js` | Maps `ApiError`, `ZodError`, JSON syntax errors, and Mongoose errors into the standard error envelope.                                                                          |
| `routes/index.js`            | Mounts all versioned routes under `/api/v1`.                                                                                                                                    |
| `app.js` / `server.js`       | Clean separation between Express app setup (for tests) and process lifecycle / graceful shutdown (`SIGINT`, `SIGTERM`).                                                         |

---

## Prerequisites

- **Node.js** `>= 20.19.0` (required by the patched Mongoose 9 dependency; LTS recommended)
- **pnpm** `>= 9.0.0`
- Optional for database persistence: a **MongoDB Atlas** cluster URI or local MongoDB instance

---

## Installation

VisionCraft uses **pnpm workspaces** at the repository root. Install all root, frontend, and backend dependencies with:

```bash
pnpm install
```

---

## Environment Configuration

VisionCraft intentionally uses **one single `.env` file** located at `backend/.env` (gitignored). There are no `.env.example`, `.env.production`, or `.env.test` files.

- The backend loads `backend/.env` explicitly via `backend/src/config/env.js`.
- The frontend Vite config sets `envDir: '../backend'` and `envPrefix: 'VITE_'`, so **only** `VITE_*` variables (such as `VITE_API_BASE_URL`) are exposed to the browser bundle — backend secrets never reach client code.

### Keys in `backend/.env`

| Variable                   | Required                             | Purpose                                                                               |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| `PORT`                     | No (default `5000`)                  | HTTP listen port.                                                                     |
| `NODE_ENV`                 | No (default `development`)           | `development`, `test`, or `production`.                                               |
| `MONGODB_URI`              | Production only                      | MongoDB Atlas or local connection string.                                             |
| `CLIENT_ORIGIN`            | No (default `http://localhost:3000`) | Comma-separated CORS allowed origins; wildcard is rejected in production.             |
| `COOKIE_SAME_SITE`         | No                                   | Defaults to `lax` locally and `none` in production for cross-site refresh cookies.    |
| `COOKIE_SECURE`            | No                                   | Defaults to `true` in production and `false` elsewhere. Required for `SameSite=none`. |
| `VITE_API_BASE_URL`        | Frontend                             | Base URL for all frontend API requests (e.g. `http://localhost:5000/api/v1`).         |
| `JWT_ACCESS_SECRET`        | Production only                      | Signing secret for access tokens.                                                     |
| `JWT_REFRESH_SECRET`       | Production only                      | Signing secret for refresh tokens.                                                    |
| `JWT_ACCESS_EXPIRES_IN`    | No (default `15m`)                   | Access token lifetime.                                                                |
| `JWT_REFRESH_EXPIRES_IN`   | No (default `7d`)                    | Refresh token lifetime.                                                               |
| `CLOUDINARY_CLOUD_NAME`    | Configured                           | Cloudinary account cloud name.                                                        |
| `CLOUDINARY_UPLOAD_PRESET` | Configured                           | Cloudinary upload preset name.                                                        |
| `CLOUDINARY_API_KEY`       | Configured                           | Cloudinary API key.                                                                   |
| `CLOUDINARY_SECRET`        | Configured                           | Cloudinary API secret.                                                                |
| `AI_ENABLED`               | Optional (`false`)                   | Master switch for backend text AI features.                                           |
| `AI_PROVIDER`              | Optional (`openrouter`)              | Active AI text provider (`openrouter`, `custom`).                                     |
| `OPEN_ROUTER_API_KEY`      | Configured                           | OpenRouter API key.                                                                   |
| `OPENROUTER_MODEL`         | Optional                             | OpenRouter model slug.                                                                |
| `OPENROUTER_BASE_URL`      | Optional                             | Defaults to `https://openrouter.ai/api/v1`.                                           |
| `IMAGE_GEN_ENABLED`        | Optional (`false`)                   | Master switch for optional image generation.                                          |
| `IMAGE_GEN_PROVIDER`       | Optional                             | Provider identifier for image generation.                                             |
| `IMAGE_GEN_API_KEY`        | Optional                             | Provider API key.                                                                     |
| `IMAGE_GEN_MODEL`          | Optional                             | Model identifier for image generation.                                                |

---

### Production deployment (Vercel + Railway)

| Service         | Setting             | Value or handling                                               |
| --------------- | ------------------- | --------------------------------------------------------------- |
| Vercel frontend | Production URL      | `https://frontend-plum-zeta-97.vercel.app`                      |
| Vercel frontend | `VITE_API_BASE_URL` | `https://visioncraft-production-281c3fe8.up.railway.app/api/v1` |
| Railway backend | Backend URL         | `https://visioncraft-production-281c3fe8.up.railway.app`        |
| Railway backend | `CLIENT_ORIGIN`     | `https://frontend-plum-zeta-97.vercel.app` (no trailing slash)  |

`VITE_API_BASE_URL` is intentionally public and must be a Vercel **Config** variable, not a Secret. Vite embeds `VITE_*` values in the browser bundle. Set it for the Production environment and redeploy after changing it; changing a Vercel variable does not rewrite an already-built deployment. Do not add `VITE_API_BASE_URL` to `frontend/.env`: this repository reads local Vite variables from the gitignored `backend/.env` via `frontend/vite.config.js`, while production values belong in Vercel.

The API client treats `VITE_API_BASE_URL` as the complete API prefix and service paths begin at `/auth`, `/boards`, `/media`, and so on. Do not append another `/api/v1` in frontend services. If the value is missing, requests fail through the API client's configuration guard rather than falling back to localhost.

Configure `CLIENT_ORIGIN` and server-only settings in Railway. The cross-site Vercel-to-Railway refresh cookie uses `SameSite=None; Secure` in production; the backend defaults `COOKIE_SAME_SITE` to `none` and secure cookies to enabled in production. Do not override these with `lax` or `COOKIE_SECURE=false`. Keep database credentials, JWT secrets, Cloudinary secrets, SMTP credentials, and AI provider keys in Railway's server-side secret store; none belong in Vercel frontend variables or any `VITE_*` variable. Railway supplies `PORT`; do not hardcode the production port. Keep `NODE_ENV=production` and configure server settings listed above as required by enabled backend integrations.

After deployment, verify `GET /api/v1/health/ready` on Railway. It reports service and database readiness without returning credentials. Vercel should serve SPA routes on direct navigation and refresh. Uploads use the centralized API client and authenticated `/api/v1/media/upload` endpoint; Cloudinary credentials and delivery configuration remain backend-only. A successful health check does not verify authenticated workflows, uploads, or third-party Cloudinary access.

Local development remains configured through `backend/.env` with a local API base URL. Keep that local value separate from Vercel's Production variable. Never commit `backend/.env`.

## Running the Applications

### Start both frontend and backend concurrently

```bash
pnpm run dev
```

### Start frontend only

```bash
pnpm run dev:frontend
```

Runs Vite dev server at `http://localhost:3000`.

### Start backend only

```bash
pnpm run dev:backend
```

Runs Express API with `node --watch` at `http://localhost:5000` (health check at `GET http://localhost:5000/api/v1/health`).

### Production backend start

```bash
pnpm run start:backend
```

---

## API Response Standard

All endpoints live under `/api/v1` and return consistent JSON envelopes:

**Success**

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {}
}
```

**Error**

```json
{
  "success": false,
  "message": "Something went wrong",
  "errors": []
}
```

---

## Database Setup

1. Create a free cluster in [MongoDB Atlas](https://www.mongodb.com/atlas) (or start a local `mongod`).
2. Add your connection string to `backend/.env` as `MONGODB_URI`.
3. Restart the backend. `GET /api/v1/health` will report `integrations.database.status: "connected"`.

When `MONGODB_URI` is unset during development, the backend starts with a warning and reports `status: "not_configured"` rather than failing or fabricating a connection. In `production`, missing `MONGODB_URI` causes startup to fail fast.

---

## External Integrations

- **Cloudinary:** Configured via `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_SECRET` in `backend/.env`. Access the client only via `backend/src/integrations/cloudinary/cloudinaryClient.js`.
- **AI Text (OpenRouter):** Key stored as `OPEN_ROUTER_API_KEY` in `backend/.env`. Toggle `AI_ENABLED=true` and set `OPENROUTER_MODEL` when AI features are enabled. Business logic calls `backend/src/integrations/ai/aiProvider.js` so providers can be swapped without touching controllers or services.
- **Image Generation:** Separate optional provider configured via `IMAGE_GEN_*` variables and accessed through `backend/src/integrations/ai/imageProvider.js`.

---

## Development Commands

| Command                     | Action                                             |
| --------------------------- | -------------------------------------------------- |
| `pnpm install`              | Install all workspace dependencies                 |
| `pnpm run dev`              | Run frontend and backend concurrently              |
| `pnpm run dev:frontend`     | Start Vite dev server                              |
| `pnpm run dev:backend`      | Start Express API in watch mode                    |
| `pnpm run start:backend`    | Start Express API in standard mode                 |
| `pnpm run build`            | Build production frontend bundle (`frontend/dist`) |
| `pnpm run preview:frontend` | Preview built frontend bundle                      |
| `pnpm run test`             | Run backend tests (`node --test`)                  |
| `pnpm run lint`             | Lint frontend and backend                          |
| `pnpm run format`           | Format code with Prettier                          |
| `pnpm run format:check`     | Check Prettier formatting                          |

---

## Database Architecture & Models (Prompt 03)

All models live under `backend/src/models/` and share strict runtime validation via Zod (`backend/src/validators/`):

| Model         | Purpose                                                                                                                   | Key Indexes                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `User`        | Accounts, roles, preferences (`defaultTargetYear: 2027`); `passwordHash` hidden via `select: false` & `toJSON`/`toObject` | `{ email: 1 }` unique                                                                              |
| `VisionBoard` | Owned boards with embedded validated canvas `elements` (max 200 unique ids for atomic single-document reads)              | `{ owner, updatedAt: -1 }`, `{ owner, targetYear }`, `{ owner, status }`, `{ visibility, status }` |
| `VisionTheme` | Goal/aspiration themes inside a board (12 categories, scene description, linked `imageAssets`)                            | `{ board, position }`, `{ owner, board }`                                                          |
| `MediaAsset`  | Reusable Cloudinary metadata references (no raw image binaries stored in MongoDB)                                         | `{ owner, createdAt: -1 }`, `{ owner, source }`, `{ publicId }` unique sparse                      |
| `BoardShare`  | Sharing tokens storing SHA-256 `tokenHash` only (`select: false`), independent `isCurrentlyValid()` check                 | `{ tokenHash }` unique, `{ board, isActive }`, TTL on `expiresAt`                                  |
| `AIUsage`     | Future AI provider/operation/token/cost tracking                                                                          | `{ user, createdAt: -1 }`, `{ user, operation }`                                                   |

### Data Integrity & Soft-Delete Strategy

- **Soft-deleting a board** (`softDeleteBoard`): sets `status: 'deleted'`, forces `visibility: 'private'`, sets `deletedAt`, archives its `VisionTheme` records, deactivates active `BoardShare` records, and **preserves** reusable `MediaAsset` records.
- **Deleting a media asset** (`deleteMediaAssetSafely`): clears `assetId` and sets `metadata.assetRemoved = true` in referencing `VisionBoard.elements`, pulls the ID from `VisionTheme.imageAssets`, then deletes the `MediaAsset`.

### Health & Readiness Endpoints

- `GET /api/v1/health` — liveness & integration status (never fabricates unconfigured connections).
- `GET /api/v1/health/ready` — actively pings MongoDB; returns `200` when ready or `503` (`DATABASE_UNAVAILABLE`) when disconnected/unconfigured.

### Development Seed Script

Never runs automatically and refuses to execute when `NODE_ENV=production`:

```bash
# Requires MONGODB_URI in backend/.env
pnpm --filter visioncraft-backend run seed:dev
pnpm --filter visioncraft-backend run seed:reset
```

---

## Authentication & Authorization (Prompt 04)

### Architecture

- **Access Token:** Short-lived JWT (`JWT_ACCESS_EXPIRES_IN`, default `15m`) kept **strictly in memory** (Redux `auth` slice + `apiClient` module state — never `localStorage`/`sessionStorage`).
- **Refresh Token:** Longer-lived JWT (`JWT_REFRESH_EXPIRES_IN`, default `7d`; `rememberMe` → `30d`) stored in an `HttpOnly`, `SameSite`, `Secure` (production) cookie scoped to `/api/v1/auth`.
- **Persistence Models:** `RefreshSession` (SHA-256 `tokenHash`, `familyId` replay detection, atomic single-use rotation), `PasswordResetToken` (single-use hash + TTL), and `EmailVerificationToken` (single-use hash + TTL).
- **Middleware:** `requireAuth`, `optionalAuth`, `requireRole(...roles)`, `csrfProtection` (Origin/Referer verification on cookie auth routes), `parseCookies`, and login/reset rate limiters.
- **Email Delivery:** No SMTP vendor is configured yet (`EMAIL_PROVIDER_ENABLED=false`). In `development`, reset/verification endpoints return dev-only tokens (`devResetToken` / `devVerificationToken`) for local testing; in `production`, raw tokens are never returned or logged.

### Auth Endpoints (`/api/v1/auth`)

| Method  | Endpoint               | Auth                  | Description                                                     |
| ------- | ---------------------- | --------------------- | --------------------------------------------------------------- |
| `POST`  | `/register`            | Public                | Create user, hash password, issue tokens + verification token   |
| `POST`  | `/login`               | Public (rate-limited) | Verify credentials, update `lastLoginAt`, issue tokens          |
| `POST`  | `/refresh`             | Cookie                | Rotate refresh token atomically; revokes token family on replay |
| `POST`  | `/logout`              | Cookie                | Revoke current refresh session & clear cookie (idempotent)      |
| `POST`  | `/logout-all`          | Bearer                | Revoke all active sessions for the authenticated user           |
| `GET`   | `/me`                  | Bearer                | Return authenticated user profile (never `passwordHash`)        |
| `PATCH` | `/change-password`     | Bearer                | Verify current password, prevent reuse, revoke all sessions     |
| `POST`  | `/forgot-password`     | Public (rate-limited) | Generic response; creates single-use reset token hash           |
| `POST`  | `/reset-password`      | Public (rate-limited) | Verify reset token, update password, revoke all sessions        |
| `POST`  | `/verify-email`        | Public                | Verify single-use email token hash                              |
| `POST`  | `/resend-verification` | Bearer (rate-limited) | Issue new verification token unless already verified            |

### Frontend Auth Flow

- `App.jsx` dispatches `initializeAuth()` once on startup to silently restore sessions via the `HttpOnly` refresh cookie before route guards redirect.
- `apiClient.js` attaches `Authorization: Bearer <token>` and queues concurrent `401` responses behind a single-flight `/auth/refresh` call.
- `ProtectedRoute` guards `/dashboard`, `/boards`, `/discover`, `/templates`, `/media`, `/settings`, and `/editor/:boardId`; `GuestOnlyRoute` wraps `/login`, `/register`, `/forgot-password`, and `/reset-password`.

---

## Dashboard & Vision Board Management (Prompt 05)

All `/api/v1/boards` endpoints require `Authorization: Bearer <accessToken>` and strictly scope every operation by verified `req.user._id`. Cross-user lookups return `404` so private board existence never leaks.

### Board Endpoints (`/api/v1/boards`)

| Method   | Endpoint              | Description                                                                                                                                                   |
| -------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/stats`              | MongoDB aggregation stats (`totalBoards`, `activeBoards`, `archivedBoards`, `privateBoards`, `publicBoards`, `targetYearBoards`, `targetYear`, `totalThemes`) |
| `GET`    | `/`                   | Paginated list (`page`, `limit` max 50, `search`, `status`: `active`/`archived`/`all`, `visibility`, `targetYear`, `templateId`, `sort`)                      |
| `POST`   | `/`                   | Create board (owner derived from JWT; defaults from `user.preferences`; validates `templateId`)                                                               |
| `GET`    | `/:boardId`           | Fetch single non-deleted board owned by user                                                                                                                  |
| `PATCH`  | `/:boardId`           | Update allowed metadata/design fields with optional `expectedRevision` conflict check (`409`)                                                                 |
| `POST`   | `/:boardId/duplicate` | Independent copy with new element IDs, verified asset ownership, `private` visibility, no share links                                                         |
| `PATCH`  | `/:boardId/archive`   | Idempotently archive board without deleting data                                                                                                              |
| `PATCH`  | `/:boardId/restore`   | Idempotently restore archived board to `active`                                                                                                               |
| `DELETE` | `/:boardId`           | Soft-delete board, archive themes, revoke active shares, preserve reusable `MediaAsset` records (idempotent for owner)                                        |

### Allowed `sort` Values

`updated_desc` (default), `created_desc`, `created_asc`, `title_asc`, `title_desc`, `year_asc`, `year_desc`.

### Frontend State & Views

- `frontend/src/store/slices/boardsSlice.js` handles board CRUD, stats, recent boards, stale-response request guards (`activeListRequestId`), and clears automatically on logout/session expiry.
- `/dashboard` renders the database-driven **Overview** (`DashboardPage.jsx`); `/boards` renders **My Vision Boards** (`BoardsPage.jsx`) with debounced URL-synchronized search, filters, sorting, grid/list toggle, and pagination.

---

## Vision Discovery, Goals & Theme Selection (Prompt 06)

`VisionTheme` stores one goal/aspiration and its visual scene per document inside a `VisionBoard` (multiple goals per category are separate documents ordered by `position`). Discovery wizard progress is embedded directly on `VisionBoard.discovery`.

### Discovery & Theme Endpoints (`/api/v1`)

All endpoints require `Authorization: Bearer <accessToken>` and strictly enforce board ownership (cross-user access returns `404`):

| Method   | Endpoint                           | Description                                                                                      |
| -------- | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET`    | `/vision/categories`               | Returns the 12 predefined categories (`11` preset + `Custom`) with stable Lucide icon string IDs |
| `PATCH`  | `/boards/:boardId/discovery`       | Persists `currentStep`, `lastCompletedStep`, `selectedCategories`, and `completionStatus`        |
| `GET`    | `/boards/:boardId/themes`          | Lists non-archived goals/themes ordered by `position`                                            |
| `POST`   | `/boards/:boardId/themes`          | Creates a goal/theme (validates custom category names, dates, priority, and status)              |
| `POST`   | `/boards/:boardId/themes/bulk`     | Atomically creates up to 50 goals (uses MongoDB transactions with standalone fallback)           |
| `PATCH`  | `/boards/:boardId/themes/reorder`  | Reorders themes after verifying every ID belongs to the board and user                           |
| `GET`    | `/boards/:boardId/themes/:themeId` | Fetches one theme scoped to board and owner                                                      |
| `PATCH`  | `/boards/:boardId/themes/:themeId` | Updates allowed goal, scene, caption, affirmation, priority, and status fields                   |
| `DELETE` | `/boards/:boardId/themes/:themeId` | Deletes theme and clears stale `elements[].themeId` references (idempotent)                      |

### Frontend Routes & State

- `frontend/src/store/slices/themesSlice.js` manages categories, themes CRUD, bulk create, reordering, discovery progress sync, and logout cleanup.
- `/boards/:boardId/discover` (`VisionDiscoveryPage.jsx`) implements the 8-step guided discovery wizard (Start, Chapters, Goals, Outcomes, Scenes, Captions, Review, Save) with save-and-resume progress.
- `/boards/:boardId` (`BoardDetailPage.jsx`) displays goal metrics, category filters, reordering, and inline goal CRUD.
- `/discover` (`DiscoverPage.jsx`) lets users pick a board to start, resume, or refine discovery.
- `GET /api/v1/boards` includes `discovery` so board cards and `/discover` reflect real `not_started` / `in_progress` / `completed` status.

### Automated Tests

```bash
# Backend (isolated ephemeral mongod + supertest)
pnpm --filter visioncraft-backend test

# Frontend (Vitest + React Testing Library)
pnpm --filter visioncraft-frontend exec vitest run
```

---

## Media Library & Cloudinary Integration (Prompt 07)

Images are uploaded directly to **Cloudinary** (`upload_stream`, memory storage, zero temp files on disk) under `<CLOUDINARY_FOLDER>/users/<userId>/originals/` using non-guessable generated `public_id` values. MongoDB stores only metadata and derived HTTPS delivery URLs (`thumbnailUrl`, `previewUrl`, `secureUrl`) — never raw image binaries.

### Environment Variables (`backend/.env`)

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_SECRET` (or `CLOUDINARY_API_SECRET` alias), optional `CLOUDINARY_UPLOAD_PRESET`
- `CLOUDINARY_FOLDER` (default `visioncraft`)
- `MAX_UPLOAD_SIZE_MB` (default `10`), `MAX_UPLOAD_FILES` (default `10`)
- Never exposed to `frontend/dist/` or `VITE_*`.

### Supported Formats & Security

- Allowed upload formats: **JPEG, PNG, WebP, AVIF** (verified via magic-byte signatures, blocking disguised SVG/HTML/XML payloads).
- Path traversal sanitization, per-owner SHA-256 `contentHash` duplicate detection, upload rate limiting, and atomic Cloudinary rollback if persistence fails.

### Media Endpoints (`/api/v1`)

All endpoints require `Authorization: Bearer <accessToken>` and strictly enforce ownership (`404` on cross-user access):

| Method   | Endpoint                                           | Description                                                                                                                        |
| -------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/media/upload`                                    | Multipart upload (`files`, up to `MAX_UPLOAD_FILES`), rate-limited                                                                 |
| `GET`    | `/media/stats`                                     | Aggregated `totalAssets`, `totalImages`, `totalStorageBytes`, `totalStorageMB`, `favoriteCount`, `uploadedCount`, `generatedCount` |
| `GET`    | `/media`                                           | Paginated library (`page`, `limit`, `search`, `format`, `source`, `isFavorite`, `tags`, allowlisted `sort`)                        |
| `GET`    | `/media/:assetId`                                  | Single asset details + live `usage` across boards and goals                                                                        |
| `PATCH`  | `/media/:assetId`                                  | Update `displayName`, `altText`, `tags` (deduped/lowercased), `isFavorite`                                                         |
| `DELETE` | `/media/:assetId`                                  | Safe delete (`409` if referenced unless `?force=true`; marks `pending_cleanup` if Cloudinary fails)                                |
| `POST`   | `/media/bulk-delete`                               | Reports `{ deleted, blocked, failed, summary }` explicitly                                                                         |
| `POST`   | `/boards/:boardId/themes/:themeId/assets`          | Attach reusable owned assets to a goal/theme                                                                                       |
| `DELETE` | `/boards/:boardId/themes/:themeId/assets/:assetId` | Detach reference without deleting the reusable `MediaAsset`                                                                        |

### Frontend State & Components

- `frontend/src/store/slices/mediaSlice.js` manages library items, stats, selections, mutations, stale-request guards, and logout cleanup.
- `/media` (`MediaLibraryPage.jsx`): DB stats, drag-and-drop `MediaUploadModal` (real batch progress + abort cancellation + retry), `MediaCard`, `MediaDetailModal` (preview, metadata/tags editor, usage info, prev/next), bulk delete, and URL-synced filters/pagination.
- `MediaPickerModal.jsx`: reusable asset picker integrated with `BoardDetailPage.jsx` and ready for the upcoming interactive editor.

---

## Interactive Vision Board Editor (Prompt 08)

Route: `/boards/:boardId/editor` (`VisionEditorPage.jsx` → `VisionEditor.jsx`). Legacy `/editor/:boardId` URLs with persisted MongoDB ObjectIds automatically redirect to `/boards/:boardId/editor`; sample slug previews remain preserved.

### Canvas Interaction Architecture

- **Engine:** Pure DOM + Pointer Events (`translate3d` / `rotate`, 8-handle resize, lollipop rotation handle, `Shift` aspect-ratio lock & 15° rotation snapping, `Space` + drag panning, double-click inline text `<textarea>`). Zero heavy third-party canvas libraries — preserves native accessibility, Lucide stickers, deterministic Vitest tests, and `html-to-image` export readiness.
- **Element types:** `image` (resolved from owned `MediaAsset`), `text` (heading/subheading/body/affirmation), `shape` (`rectangle`, `rounded-rectangle`, `circle`, `line`), and `sticker` (12 curated Lucide accents).
- **Snapping & Alignment Guides:** Snaps against canvas edges/center, other visible elements, and configurable dot grid (`10` / `20` / `40` px). Hold `Alt` while dragging to bypass snapping temporarily.
- **Canvas presets:** Landscape (`1600×1200`), Square (`1200×1200`), Portrait (`1200×1600`), or custom (`200–6000 px`). Changing dimensions never discards existing elements.

### Editor API Endpoints (`/api/v1`)

| Method | Endpoint                  | Description                                                                                                                                                                                               |
| ------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/boards/:boardId/editor` | Returns board metadata, `canvasSettings`, `designSettings`, board `themes`, and elements with **freshly resolved** owned `MediaAsset` URLs                                                                |
| `PUT`  | `/boards/:boardId/editor` | Validates and persists structured canvas document explicitly; rejects duplicate IDs, unsupported types, invalid ranges, non-owned `assetId`, and cross-board `themeId`; strips client-supplied image URLs |

### Explicit Save & Undo/Redo

- **Save:** Debounced autosave (`1200ms`), serialized single-flight save queue, explicit Save button (`Cmd/Ctrl + S`), exponential-backoff retry with jitter, online/offline detection, per-user/per-board draft recovery, optimistic concurrency (`expectedVersion` -> `409 Conflict`), and persistent server revision history (see Prompt 10 below).
- **Undo/Redo:** Local Redux history stacks (`past` / `future`, capped at `50` entries) with grouped snapshots for continuous drag/resize/rotate gestures.

### Keyboard Shortcuts

`Cmd/Ctrl + S` (Save), `Cmd/Ctrl + Z` (Undo), `Cmd/Ctrl + Shift + Z` / `Y` (Redo), `Cmd/Ctrl + D` (Duplicate), `Cmd/Ctrl + A` (Select all), `Arrow` / `Shift + Arrow` (Nudge `2px` / `16px`), `Cmd/Ctrl + ] / [` (Layer forward/back), `Delete` / `Backspace` (Delete), `Space + Drag` (Pan), `Escape` (Clear selection / close dialog), `?` (Shortcut legend). Never intercepted while typing in inputs/textareas.

---

## Vision Board Templates & Design Customization (Prompt 09)

### Architecture

- **System starter templates (18 total across 12 categories):** Version-controlled static definitions in `backend/src/constants/systemTemplates.js` (read-only, deterministic, no DB seeding duplicates). Uses the exact Prompt 08 editor document structure with explicit placeholder image slots (`assetId: null`, `url: ''`) and lightweight `previewElements` for accurate scaled thumbnails.
- **Personal templates:** MongoDB-backed `backend/src/models/Template.js` strictly scoped by `owner` (`req.user._id`). Deleting a personal template never affects boards created from it.

### Template API Endpoints (`/api/v1`)

| Method   | Endpoint                 | Description                                                                                   |
| -------- | ------------------------ | --------------------------------------------------------------------------------------------- |
| `GET`    | `/templates`             | Paginated system template gallery (`search`, `category`, `featured`, `sort`, `page`, `limit`) |
| `GET`    | `/templates/mine`        | Paginated authenticated user's personal templates                                             |
| `GET`    | `/templates/:templateId` | Full system template or owned personal template document                                      |
| `POST`   | `/templates`             | Save current editor layout as a private personal template (validates asset ownership)         |
| `PATCH`  | `/templates/:templateId` | Update personal template metadata (`403` on system templates)                                 |
| `DELETE` | `/templates/:templateId` | Delete owned personal template (`403` on system templates)                                    |
| `POST`   | `/boards/from-template`  | Create a new independent `VisionBoard` with regenerated `el-<uuid>` element IDs               |

### Design Customization (`EditorDesignPanel.jsx` & `designPresets.js`)

- **Scope toggle:** `Entire board` vs `Selected elements` for palettes and typography.
- **12 curated color palettes:** `Warm Minimal`, `Soft Neutral`, `Sage & Earth`, `Ocean Calm`, `Sunset Energy`, `Lavender Dreams`, `Monochrome`, `Modern Editorial`, `Bold & Vibrant`, `Pastel Studio`, `Midnight Contrast`, `Natural Harmony`.
- **6 typography pairings:** `Studio Sans`, `Editorial Classic`, `Modern Serif`, `Creative Mono`, `Bold Poster`, `Airy Light`.
- **8 layout presets:** `Balanced Grid`, `Editorial Collage`, `Photo Mosaic`, `Vertical Story`, `Center Focus`, `Asymmetric Gallery`, `Clean Minimal`, `Magazine Layout` (deterministic coordinate transformations preserving all content & media references).
- **Undo/Redo:** All palette, typography, layout, and template replace/append actions push local editor history snapshots.

---

## Autosave, Draft Recovery & Board Revision Management (Prompt 10)

### Autosave Lifecycle (`frontend/src/features/editor/`)

- **Debounce & single-flight queue (`autosaveCoordinator.js`):** Changes to persistent editor fields (`canvasSettings`, `designSettings`, `elements`) schedule a debounced save (`AUTOSAVE_DEBOUNCE_MS = 1200`). Edits made during an in-flight request are coalesced into a single follow-up write so older snapshots never overwrite newer ones.
- **Retry & offline awareness:** Transient network/`5xx` errors retry with exponential backoff + jitter (`AUTOSAVE_MAX_RETRIES = 3`, `AUTOSAVE_BASE_RETRY_DELAY_MS = 1000`). Permanent `4xx` / `409` errors never auto-retry. Going offline pauses requests (`You're offline`); reconnecting checks the server version before retrying or surfacing a conflict.
- **Explicit Save compatibility:** Clicking **Save** or pressing `Cmd/Ctrl + S` flushes pending autosaves immediately via `coordinator.flush('manual_save')`.
- **Save status indicator (`SaveStatusIndicator.jsx`):** Announces `saved` (`All changes saved`), `unsaved` (`Unsaved changes`), `saving` (`Saving...`), `error` (`Save failed` + Retry), `offline` (`You're offline`), `conflict` (`Changes need attention` + Review), and `recovering` (`Recovering changes...`) via `aria-live="polite"`. Collapses cleanly to an icon-only pill below `768px` (keeping `sr-only` text).
- **Undo/Redo dirty-state sync:** `computeDocumentSignature()` compares the active state against `lastSavedSignature` so undoing back to the last persisted state restores `All changes saved` without redundant writes.

### Local Draft Recovery (`draftStorage.js`)

- Persists structured editor snapshots in `localStorage` under `vc_draft_v1:<userId>:<boardId>` (image URLs stripped; never stores secrets, auth tokens, or binaries).
- Validates ownership and board ID on load, tolerates corrupt JSON / quota errors, and clears user drafts on logout (`logoutUser`, `logoutAllDevices`, `clearSession`).
- `DraftRecoveryBanner.jsx` offers **Recover changes** or **Discard draft** when local edits differ from the server document; stale `baseVersion` drafts open `ConflictResolutionModal.jsx`.

### Optimistic Concurrency & Revision History (`backend/`)

- **`BoardRevision` model (`backend/src/models/BoardRevision.js`):** Stores immutable structured snapshots (`canvasSettings`, `designSettings`, `elements`), `revisionNumber`, `documentVersion`, `source` (`autosave`, `manual_save`, `template_apply`, `conflict_resolution`, `restore`, `checkpoint`), `summary`, `elementCount`, and canonical `documentHash` (hidden in JSON).
- **Concurrency control (`editorService.js`):** `PUT /api/v1/boards/:boardId/editor` accepts `expectedVersion`, skips version bumps/revisions when canonical hashes match (`unchanged: true`), uses atomic conditional `findOneAndUpdate`, and returns `409 Conflict` with `{ conflict: true, expectedVersion, serverVersion, lastEditedAt }` on stale writes unless `forceOverwrite: true` is explicitly chosen.
- **Retention & throttling (`revisionService.js`):** Retains up to `MAX_REVISIONS_PER_BOARD = 50` checkpoints per board and throttles routine `autosave` revisions to `2 minutes` (`AUTOSAVE_REVISION_INTERVAL_MS`), while always checkpointing before `template_apply`, `conflict_resolution`, and `restore`.

### Revision History API Endpoints (`/api/v1/boards/:boardId/revisions`)

All endpoints require `Authorization: Bearer <accessToken>` and strictly enforce board ownership (`404` on cross-user or cross-board lookups):

| Method | Endpoint                                         | Description                                                                                                                                              |
| ------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/boards/:boardId/revisions`                     | Paginated revision metadata (excludes full `snapshot` & `documentHash`)                                                                                  |
| `GET`  | `/boards/:boardId/revisions/:revisionId`         | Full read-only snapshot with freshly resolved owned `MediaAsset` URLs & `removedAssetCount`                                                              |
| `POST` | `/boards/:boardId/revisions/:revisionId/restore` | Checks `expectedVersion` (`409` if stale), checkpoints current board, restores snapshot atomically, increments version, and records a `restore` revision |

### Frontend Verification Commands

```bash
# Backend (78 tests, isolated mongod + supertest)
cd backend && NODE_ENV=test node --test src/tests/*.test.js

# Frontend (52 tests, Vitest + React Testing Library)
cd frontend && npx vitest run && npx vite build
```

---

## Optional AI Assistance & Intelligent Vision Board Helpers (Prompt 11)

VisionCraft’s AI assistance is **optional and disabled by default** (`AI_ENABLED=false`). Every manual discovery, goal, scene, caption, affirmation, and editor workflow works fully without AI configured.

### Provider-Independent Architecture

- All text AI calls route exclusively through `backend/src/integrations/ai/aiProvider.js` (OpenAI-compatible Chat Completions over native `fetch` with `AbortController` timeouts). Never call AI providers from React or expose API keys via `VITE_*`.
- Primary provider: **OpenRouter** (`OPEN_ROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL`). Also supports **OpenAI** (`AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL`).
- **Billing note:** OpenAI API usage is billed separately from a ChatGPT subscription. A ChatGPT subscription does **not** include OpenAI API credits. OpenRouter usage is likewise billed separately per token/model.
- Actual image generation (`IMAGE_GEN_ENABLED`) remains disabled by default; Prompt 11 implements the **image-generation prompt assistant** (text prompts only).

### Configuration (`backend/.env` — single env file)

| Variable                           | Default                        | Purpose                                                                                               |
| ---------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `AI_ENABLED`                       | `false`                        | Master toggle for AI generation endpoints                                                             |
| `AI_PROVIDER`                      | `openrouter`                   | `openrouter` (primary) or `openai`                                                                    |
| `OPEN_ROUTER_API_KEY`              | optional                       | OpenRouter API key (backend-only)                                                                     |
| `OPENROUTER_MODEL`                 | optional                       | Model slug required when `AI_ENABLED=true` with OpenRouter (e.g. `nvidia/nemotron-3.5-super-vl:free`) |
| `OPENROUTER_BASE_URL`              | `https://openrouter.ai/api/v1` | OpenRouter base URL                                                                                   |
| `AI_IMAGE_ANALYSIS_ENABLED`        | `true`                         | Enables multimodal image analysis when model supports image input                                     |
| `OPENAI_API_KEY`                   | optional                       | OpenAI API key (only if `AI_PROVIDER=openai`)                                                         |
| `OPENAI_MODEL`                     | optional                       | OpenAI model slug (only if `AI_PROVIDER=openai`)                                                      |
| `AI_MAX_REQUESTS_PER_USER_PER_DAY` | `30`                           | Daily UTC request cap per user (`429` with `resetAt`)                                                 |
| `AI_MAX_OUTPUT_TOKENS`             | `1200`                         | Max tokens requested per completion                                                                   |
| `AI_REQUEST_TIMEOUT_MS`            | `30000`                        | Upstream provider timeout in milliseconds                                                             |

### AI Endpoints (`/api/v1/ai`)

| Method   | Endpoint                   | Auth                  | Description                                                                                                     |
| -------- | -------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/status`                  | Public                | Safe feature flags & configured limits (never leaks keys/billing/errors)                                        |
| `GET`    | `/usage`                   | Bearer                | Authenticated user's today count, daily limit, UTC `resetAt`, token totals, and recent metadata                 |
| `GET`    | `/saved-prompts`           | Bearer                | List authenticated user's saved AI image prompts                                                                |
| `POST`   | `/saved-prompts`           | Bearer                | Save a generated image prompt to MongoDB (owner-scoped)                                                         |
| `DELETE` | `/saved-prompts/:promptId` | Bearer                | Delete an owned saved prompt                                                                                    |
| `POST`   | `/refine-goal`             | Bearer (rate-limited) | Refine a rough goal (`default`, `specific`, `realistic`, `milestones`, `simplify`, `ambitious`, `alternatives`) |
| `POST`   | `/generate-goals`          | Bearer (rate-limited) | Convert aspirations into structured goals with milestones, habits, obstacles, and follow-up questions           |
| `POST`   | `/breakdown-goal`          | Bearer (rate-limited) | Break a goal into milestones, weekly actions, daily habits, indicators, obstacles, and solutions                |
| `POST`   | `/suggest-themes`          | Bearer (rate-limited) | Recommend life chapters strictly from VisionCraft's 12-category allowlist                                       |
| `POST`   | `/suggest-scenes`          | Bearer (rate-limited) | Generate 3 vivid, photographable visual scene concepts                                                          |
| `POST`   | `/board-content`           | Bearer (rate-limited) | Generate board titles, descriptions, AI-original statements, affirmations, keywords, visual direction           |
| `POST`   | `/text-assist`             | Bearer (rate-limited) | Editor text assistant (13 actions: generate, rewrite, improve, shorten, expand, grammar, tone, etc.)            |
| `POST`   | `/generate-captions`       | Bearer (rate-limited) | Generate 4 concise tone-matched captions                                                                        |
| `POST`   | `/generate-affirmations`   | Bearer (rate-limited) | Generate 4 grounded, present-tense affirmations                                                                 |
| `POST`   | `/generate-image-prompt`   | Bearer (rate-limited) | Build editable text-to-image prompts (1–3 variations) with style & aspect ratio controls                        |
| `POST`   | `/analyze-image`           | Bearer (rate-limited) | Analyze an owned `MediaAsset` via multimodal model (explicit user action only)                                  |
| `POST`   | `/recommend-design`        | Bearer (rate-limited) | Recommend real supported color palettes, typography pairings, and layout presets (allowlist-filtered)           |
| `POST`   | `/recommend-templates`     | Bearer (rate-limited) | Match goals to real system or personal templates (allowlist-filtered)                                           |
| `POST`   | `/organize-board`          | Bearer (rate-limited) | Suggest sections, groupings, duplicates, missing categories, hierarchy, and clutter reduction tips              |
| `POST`   | `/review-board`            | Bearer (rate-limited) | Provide constructive clarity, alignment, consistency, and layout feedback                                       |
| `POST`   | `/chat`                    | Bearer (rate-limited) | Board-context read-only AI assistant (bounded history; never modifies boards automatically)                     |

### Production Deployment (Railway + Vercel)

- Configure AI **exclusively on Railway** (`AI_ENABLED=true`, `AI_PROVIDER=openrouter`, `OPEN_ROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL=https://openrouter.ai/api/v1`, optional `AI_IMAGE_ANALYSIS_ENABLED=true`, `AI_MAX_REQUESTS_PER_USER_PER_DAY=30`).
- **Never** add `OPEN_ROUTER_API_KEY` or `OPENAI_API_KEY` to Vercel or any `VITE_*` variable.
- Redeploy Railway after modifying backend environment variables.
- Image generation remains disabled (`IMAGE_GEN_ENABLED=false`) until a separate image-generation provider is configured (`IMAGE_GEN_PROVIDER`, `IMAGE_GEN_API_KEY`, `IMAGE_GEN_MODEL`).

### Privacy, Safety & Cost Controls

- User inputs are sent as strictly JSON-delimited untrusted data separate from system instructions (`backend/src/services/aiPrompts.js`).
- All provider responses are strictly validated with Zod (`backend/src/validators/aiSchemas.js`) and stripped of HTML tags before returning.
- `AIUsage` tracks token counts, model, status, latency, and safe error codes **without** storing full private user prompts or generated personal content.
- Short-lived per-user response caching (5 min), per-user rate limiting (12 req/min), concurrency cap (2 in-flight), and daily quota checks prevent accidental spend.
- Every accepted suggestion in Discovery or the Editor routes through existing state/Redux actions (`updateElement` / `addElement` preserves undo/redo, autosave, and revision history).

### Testing With Mocked Provider (No Billable Calls)

Both `backend/src/tests/ai.integration.test.js` and `frontend/src/tests/ai.test.jsx` use deterministic mocked providers (`setAiProviderForTests` / mocked `apiClient`) and never make billable upstream calls.

---

## Export System: PNG, JPG, Social Media, Wallpapers & Standalone HTML (Prompt 12)

Exports run entirely **client-side** from the structured editor document (`canvasSettings`, `elements`, and authorized HTTPS asset URLs) without adding unnecessary backend endpoints or mutating the saved board document/revision history.

### Supported Formats (`frontend/src/features/export/`)

- **PNG:** Lossless raster export with optional alpha transparency (`transparent` toggle).
- **JPG:** Compressed raster export with configurable quality slider (default `0.92`, opaque frame background).
- **Standalone HTML:** Lightweight, responsive, zero-JavaScript HTML5 document using percentage/`cqw` scaling and restrictive Content Security Policy (`default-src 'none'`). **Embedded (Offline)** mode embeds raster assets up to a `12 MB` asset budget; oversized pre-embedded assets are omitted and other oversized assets fall back to their remote URL. The download status reports omissions and remote dependencies. **Remote URLs** mode keeps image URLs in the file and requires the hosting URLs to remain available.

### Dimension Presets (`exportPresets.js`)

| Preset            | Dimensions       | Aspect Ratio | Intended Use                       |
| ----------------- | ---------------- | ------------ | ---------------------------------- |
| Original Canvas   | Board dimensions | Original     | Preserve current canvas            |
| Square Post       | `1080 × 1080`    | `1:1`        | Instagram & LinkedIn square        |
| Portrait Post     | `1080 × 1350`    | `4:5`        | Social feed portrait               |
| Landscape Post    | `1200 × 675`     | `16:9`       | Social banner                      |
| Story             | `1080 × 1920`    | `9:16`       | Stories & Reels                    |
| Phone Wallpaper   | `1170 × 2532`    | `9:19.5`     | Modern phone lock screen           |
| Android Wallpaper | `1080 × 2400`    | `9:20`       | Standard Android display           |
| Large Wallpaper   | `1290 × 2796`    | `9:19.5`     | Large flagship display             |
| HD Landscape      | `1920 × 1080`    | `16:9`       | Desktop & presentation             |
| Custom Size       | User-defined     | Locked/free  | `100–4096 px` per side (`≤ 12 MP`) |

### Fidelity, Safety & Performance Controls

- **Fit & Fill:** Preserves aspect ratio with optional horizontal/vertical offset panning (`[-1, 1]`). Phone wallpaper presets show **preview-only** clock/home-bar safe-area guides (never rendered in final files).
- **Fonts & CORS Assets:** Waits for `document.fonts.ready` before drawing; sets `img.crossOrigin = 'anonymous'` before `src`; validates allowlisted URL schemes (`https:`, `http:`, safe raster `data:image/*`). Reports blocked/missing images explicitly with a user-approved `"Continue without missing images"` fallback. Image waits are cancellable.
- **HTML XSS Protection:** All dynamic text, titles, attributes, colors, and font names are escaped/sanitized; hidden elements and editor chrome (handles, grid, selection outlines) are excluded; zero inline JS or secrets.
- **Memory Safety:** Renders through a single Canvas 2D element and explicitly clears backing store (`canvas.width = 0; canvas.height = 0`) and revokes temporary Blob URLs after download.
- **Non-Destructive:** Flushes pending autosave when the document is dirty (warns if a version conflict exists), then exports the current local structured document. Export does not alter board dimensions, elements, undo stack, or revisions. Filenames are sanitized (`visioncraft-<slug>-<WxH>.<ext>`).

### Export limits and troubleshooting

- Raster exports are limited to `4096 px` per side and `12 MP` total to reduce browser memory pressure. For a rejected size, choose a smaller preset or custom dimensions. Output quality is never silently reduced; JPG quality is controlled by the user.
- A missing image or CORS-blocked raster asset stops the first export attempt and identifies the asset. The user can retry while omitting unavailable images. Cancellation interrupts active image loads.
- An embedded HTML export can use remote URLs if an image cannot be embedded or the `12 MB` embedding budget is exceeded. Check the download status for that dependency; use Remote URLs mode when a smaller file is preferred. Offline HTML cannot show assets omitted by the size limit.
- The standalone HTML uses modern browser features including CSS `aspect-ratio` and container query units (`cqw`). Older browsers may not scale text and layout correctly. Raster exports rely on browser canvas limits and fonts available to that browser; a font timeout uses the browser fallback font.
- If the browser blocks a download, allow downloads for the VisionCraft site and retry. Repeated exports use temporary object URLs that are revoked after the download is triggered.

### Export Tests

```bash
cd frontend && npx vitest run src/tests/export.test.jsx
```

## Public, Unlisted & Private Board Sharing (Prompt 13)

VisionCraft boards are private by default. Owners can create read-only unlisted links or explicitly publish a board with a public link. Unlisted links are excluded from discovery and receive `noindex`/`nofollow` response headers. Public boards are not automatically listed or indexed. Switching a board to private revokes all active links; switching to unlisted keeps unlisted links and revokes public links.

Share tokens contain 256 bits of random entropy. The API returns a raw token only on creation or regeneration and stores only its SHA-256 hash. Expiration is checked on every request (the database TTL index is cleanup only). Owners can revoke or regenerate links; regeneration revokes the old token. Optional link passwords use bcrypt hashes and a rate-limited verification endpoint. Successful password verification returns a 15-minute signed read-only share credential held in page memory by the frontend.

Public board responses use an allowlisted presentation DTO. They contain board title/description, canvas settings, elements, and only media URLs referenced by those elements or the background. They do not return user data, private discovery records, revisions, themes, or the owner's media library. Shared links are read-only; existing mutation APIs still require normal owner authentication and ownership checks.

Troubleshooting: a revoked, expired, archived, deleted, or invalid link returns an unavailable response. Password errors use one generic message. If a link was created earlier and its URL is no longer available, regenerate it; raw tokens are intentionally not retained for later retrieval. Use the sharing controls on the board detail page to publish, change privacy, set expiration, add a password, regenerate, or revoke a link.

## Account settings, sessions & notifications (Prompt 14)

Authenticated users can open `/settings` to edit their display name and save appearance, timezone, date-format, and optional email-notification preferences. The registered email address and avatar are shown read-only because the current app has no verified email-change or profile-image selection flow. Settings are stored under the existing `User.preferences` document, so accounts without saved preferences receive schema defaults without a migration. Theme options are light, dark, and system; a non-sensitive local preference is used only to reduce a theme flash while the authenticated settings load. Board canvas colors and export output are not changed by workspace theme selection.

Settings APIs:

- `GET /api/v1/auth/me/preferences` — return the authenticated user's preferences and whether SMTP delivery is configured.
- `PATCH /api/v1/auth/me/preferences` — validate and update appearance, timezone, date format, or optional notification preferences.
- `PATCH /api/v1/auth/me/profile` — update the authenticated user's display name only.
- `GET /api/v1/auth/sessions` — list active device sessions without token or IP data.
- `DELETE /api/v1/auth/sessions/:familyId` — revoke one other device session.
- `DELETE /api/v1/auth/sessions/others` — revoke all other device sessions.

Session revocation marks refresh-session families revoked; access tokens carry a session-family identifier and protected requests reject missing, expired, or revoked families. Existing sessions receive a tracked access token on their next refresh. Password changes continue to require the current password and revoke all sessions.

VisionCraft has transient toast feedback but no persistent in-app notification feed or notification event pipeline. Preference toggles save users' choices; they do not fabricate notifications or promise delivery. Email delivery uses the existing SMTP adapter and requires `EMAIL_PROVIDER_ENABLED=true`, `EMAIL_PROVIDER=smtp`, and the SMTP settings in the single `backend/.env`; no provider credentials are exposed to the frontend. Optional notification events are not sent until a matching event handler is implemented. Security notices are not user-disableable.

Account deletion is not exposed in settings. The current application has user-owned Cloudinary assets and no transactional account-deletion workflow that can guarantee remote asset cleanup and record consistency; deleting only the user record would orphan those assets. Use the existing account/session controls until a coordinated deletion workflow is added.

Manual settings checks: sign in to a disposable account, open `/settings`, save a display name and each preference, reload and confirm the values persist, revoke a second session and confirm its next protected request is rejected. The repository's current computer-control integration may not expose native Chrome viewport resizing; do not record requested viewport values as tested unless the browser reports those dimensions.

## Security and reliability audit (Prompt 15)

The backend uses patched Mongoose 9 and Zod 4 releases. Node.js 20.19 or newer is required by Mongoose 9. Production startup rejects `CLIENT_ORIGIN=*` because credentialed CORS must use explicit origins. The in-process rate limiter has a bounded key table, reclaims expired identities, and rejects new identities while full; the public share password limiter hashes its token/IP key before keeping it in memory. This limiter is process-local, so horizontally scaled production deployments need a shared store and an explicit trusted-proxy configuration before using forwarded client IPs.

Mongoose transaction paths retain their standalone-database fallback. Test connections disable retryable writes only in `NODE_ENV=test`; production connection defaults are unchanged. Mongoose update calls use `returnDocument: 'after'`.

Automated security and feature tests cover authentication/session revocation, ownership and strict request validation, upload signatures and rollback, public sharing DTOs, NoSQL operator stripping, safe error responses, rate-limit capacity, board revisions, editor persistence, and preferences. Run `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm build`, and `pnpm audit --recursive` from the repository root.

Browser-level responsive and workflow verification remains a manual requirement when native Chrome control is unavailable. At each target viewport, first confirm the browser-reported `window.innerWidth` and `window.innerHeight`; then inspect the dashboard, settings, editor, export modal, sharing modal, and public viewer. Automated component tests do not replace this check. The production build still reports large JavaScript chunks; no bundle-splitting change was made without browser profiling evidence.

## AI-Powered Social Media Resizer (Prompt 17)

Users can adapt any existing vision board into platform-specific social media formats without modifying the original board, its autosave state, or its revision history. Launch it via **"Resize for Social Media"** on the board detail page (`/boards/:boardId`) or inside the editor toolbar (`EditorToolbar` desktop button and `More` menu).

### Supported Platforms & Export Canvas Dimensions

| Platform  | Format            | Dimensions    | Aspect Ratio |
| --------- | ----------------- | ------------- | ------------ |
| LinkedIn  | Profile banner    | `1584 × 396`  | `4:1`        |
| LinkedIn  | Company banner    | `1128 × 191`  | `5.9:1`      |
| Instagram | Square post       | `1080 × 1080` | `1:1`        |
| Instagram | Portrait post     | `1080 × 1350` | `4:5`        |
| Instagram | Story             | `1080 × 1920` | `9:16`       |
| Facebook  | Cover             | `851 × 315`   | `2.7:1`      |
| YouTube   | Channel banner    | `2560 × 1440` | `16:9`       |
| Pinterest | Standard pin      | `1000 × 1500` | `2:3`        |
| X         | Header            | `1500 × 500`  | `3:1`        |
| Custom    | Custom dimensions | `100–4096 px` | User-defined |

> **Safe-area note:** These dimensions represent export canvas sizes, **not** guarantees of platform safe areas. The preview-only dashed safe-area overlay is an approximate visual guide (excluded from exported PNG/JPG files) because platforms update profile-photo overlaps and UI chrome across devices and app versions.

### Layout Transformation Engine & Non-Destructive Workflow

- Implemented in `frontend/src/features/resizer/resizeLayoutEngine.js` as pure, non-mutating transforms over the structured canvas document (`canvasSettings` + `elements`).
- Supports **Fit** (preserve all content without cropping), **Fill** (cover target dimensions with controlled crop), **Center / Top / Bottom** alignment, custom horizontal/vertical offset sliders, text readability scale, and padding background swatches.
- Preserves element aspect ratios (never stretches images or distorts text), rotation, z-index stacking order, backgrounds, and decorative elements. Text font sizes are clamped to `[10, 240] px` on the output canvas.
- **Export reuse:** Delegates PNG/JPG rendering, quality control, cancellation, CORS fallback, and filename sanitization directly to the existing `runBoardExport` pipeline (`frontend/src/features/export/exportService.js`).
- **Save as new board:** Explicitly creates a separate copy via `createBoardRequest` using fresh element IDs and unlinked `themeId: null` values while keeping the original board untouched.

### OpenRouter AI Layout Recommendations & Fallback

- Backend endpoint: `POST /api/v1/ai/resize-recommendations` (protected by `requireAuth`, `aiRateLimiter`, and strict Zod validation; sends only compact element bounds and short stripped labels — never private user data, prompts, or credentials).
- Uses the existing OpenRouter adapter (`backend/src/integrations/ai/aiProvider.js`, model configured via `OPENROUTER_MODEL`).
- Server-side allowlisting strips hallucinated element IDs, limits `hideDecorativeIds` to `shape`/`sticker`/`decorative`, restricts `textResizeSuggestions` to `text` elements (`scaleMultiplier` `[0.65, 1.5]`), and clamps `repositionSuggestions` (`xPct`/`yPct` `[0.05, 0.95]`).
- Users preview, accept/reject per item, apply, or revert AI recommendations at any time. When AI is disabled (`AI_ENABLED=false`) or unavailable, all deterministic layout, safe-area guide, and export features continue working normally.

### Manual Browser Verification Checklist (Pending)

Verify at `1440×900`, `1280×800`, `768×1024`, `390×844`, and `375×812` with browser-reported viewport dimensions: open `"Resize for Social Media"` from both `/boards/:boardId` and `/boards/:boardId/editor`, switch across platform presets and custom dimensions, toggle safe-area guide, request/apply/revert AI tips, export PNG/JPG, save as new board, and confirm the original board remains unchanged.

## AI Social Caption Generator (Prompt 18)

Users can generate personalized social media captions directly from an existing vision board's title, description, themes/goals, visible text elements, and optional extra context — without modifying the board or automatically publishing anywhere. Launch it via **"Generate Caption"** on `/boards/:boardId` or from the editor toolbar (`EditorToolbar` button / `More` menu).

### Supported Platforms, Tones & Options

| Platform  | Limit (chars) | Hashtags | Notes                                                      |
| --------- | ------------- | -------- | ---------------------------------------------------------- |
| Instagram | `2,200`       | Max `5`  | Natural hook within first ~125 chars, clean line breaks    |
| LinkedIn  | `3,000`       | Max `5`  | Authentic professional reflection (~140 chars before fold) |
| Facebook  | `63,206`      | Max `5`  | Conversational tone, readable paragraphs                   |
| X         | `280`         | Max `3`  | Weighted count (URLs=23, emojis/CJK=2); warns without cut  |
| Pinterest | `800`         | `0`      | Keyword-rich Pin description (API v5), no hashtag clutter  |
| General   | `2,200`       | Max `5`  | Versatile copy with no forced platform formatting          |

- **Tones (10):** Inspirational, Motivational, Professional, Personal, Emotional, Minimalist, Confident, Reflective, Creative, Casual.
- **Lengths (3):** Short, Medium, Long.
- **Optional Controls:** Include emojis, include hashtags (disabled on Pinterest), include call to action, include engagement question, first-person voice, plus optional extra context (`≤ 600` chars).

### Backend API & AI Behavior

- **Endpoint:** `POST /api/v1/ai/captions` (reuses `requireAuth`, `aiRateLimiter`, Zod validation, `runAiGeneration`, and the existing OpenRouter adapter).
- **Goal-status honesty:** Sends explicit statuses (`planned_draft`, `in_progress`, `completed`) so AI never claims planned or active goals have already been achieved.
- **Empty board guard:** Returns `422 INSUFFICIENT_BOARD_CONTENT` without calling the provider when a board lacks description, goals, text elements, and user context.
- **Output validation & no silent truncation:** Generates 3 distinct variations (or 1 on single-card regeneration), deduplicates/caps hashtags server-side, recomputes character counts accurately (including X weighted counts), and flags over-limit X captions with a `"Regenerate shorter"` button instead of silently truncating.
- **Privacy & control:** Only compact board text is sent to OpenRouter as untrusted JSON data (no credentials or unrelated account data); clipboard copy and `.txt` export are explicit; original boards are never mutated.
- **Disabled / unavailable AI:** Shows an honest unavailable state with retry controls and never fabricates AI captions.

### Manual Browser Verification Checklist (Pending)

Verify at `1440×900`, `1280×800`, `768×1024`, `390×844`, and `375×812` with browser-reported viewport dimensions: open `"Generate Caption"` from both `/boards/:boardId` and `/boards/:boardId/editor`, switch all 6 platforms, 10 tones, 3 lengths, and 5 checkboxes, generate 3 captions, inline-edit, copy plain and with hashtags, regenerate single and all captions, confirm X limit warning, check disabled/insufficient-content states, and verify original board remains unchanged.

## AI Theme-Based Vision Board Generator (Prompt 19)

Authenticated users can launch **"Create Board with AI"** from `/dashboard` or `/boards` to transform a theme, goal description, timeframe, and visual direction into an editable vision board before anything is saved.

### Workflow (5 Steps)

1. **Theme:** Title/theme, description, life category (10 presets + Custom), and optional personal context.
2. **Goals:** Timeframe (`30_days`, `90_days`, `6_months`, `1_year`, `custom`), optional target date, up to 5 desired outcomes, optional measurable milestones, and optional first action.
3. **Style:** 9 visual styles (`Minimalist`, `Modern`, `Editorial`, `Aesthetic`, `Luxury`, `Bold and energetic`, `Calm and natural`, `Professional`, `Creative`) + existing VisionCraft `COLOR_PALETTES`.
4. **Generate:** Honest loading state with skeleton preview, cancel (`AbortController`), and retry on recoverable errors — zero fake progress percentages.
5. **Preview & Confirm:** Edit title, description, goals, and milestones; remove unwanted items or add goals; inspect the month-aware **My First Step in \<Month\>** plan (e.g., `"My First Step in January"` when targeting January — never assumes the current month), affirmations, layout suggestion, and image **search terms** (no fabricated URLs). Nothing is persisted until the user clicks **Create Vision Board**.

### Backend Endpoint & Architecture

- **Endpoint:** `POST /api/v1/ai/board-generation` (reuses `requireAuth`, `aiRateLimiter`, Zod validation, `runAiGeneration`, and the existing OpenRouter adapter configured via `AI_ENABLED`, `AI_PROVIDER`, `OPEN_ROUTER_API_KEY`, `OPENROUTER_MODEL`, and `OPENROUTER_BASE_URL`).
- **No temporary collections:** Drafts are returned directly for user editing. Only explicit confirmation creates a board via `POST /api/v1/boards` (fresh element IDs, valid `text`/`shape` canvas elements) plus linked `VisionTheme` records via `POST /api/v1/boards/:boardId/themes/bulk`.
- **Security & honesty:** Prompt-injection guards treat all user text as untrusted JSON; server overrides category, palette, layout allowlist, and first-step heading; strips any accidentally emitted URLs from `searchTerms`; returns `503` when AI is disabled without fabricating results.

### Manual Browser Verification Checklist (Pending)

Verify at `1440×900`, `1280×800`, `768×1024`, `390×844`, and `375×812` with browser-reported viewport dimensions: open `"Create Board with AI"` from `/dashboard` and `/boards`, verify validation, step navigation, cancel/retry, preview editing, month-aware first step heading, explicit creation redirecting into `/boards/:id/editor`, and no horizontal overflow or clipped modal controls.

## Board-to-Website Converter (Prompt 20)

Authenticated users can turn any existing vision board into a standalone, responsive mini-website without modifying the original board or silently changing its sharing privacy. Launch **"Convert to Website"** from `/boards/:boardId` or from the editor's `More` menu.

### Layouts, Content & Clickable Image Notes

- **6 distinct responsive layouts:** `editorial`, `masonry`, `portfolio`, `minimal`, `magazine`, and `grid` — rendered through a single shared React component (`WebsiteSiteRenderer.jsx`) with **zero** iframes and **zero** `dangerouslySetInnerHTML`.
- **Configurable sections:** Hero, About this vision, Goals, Image gallery, Milestones, Affirmations, and Closing message (toggle visibility, reorder, edit headings/descriptions).
- **Clickable image notes:** Attach a title, description, optional related goal, optional `http(s):` external link (`rel="noopener noreferrer"`), and visibility toggle per image inside `BoardWebsite.imageNotes` without altering canvas elements. Published sites open an accessible keyboard-friendly dialog (`Escape` to close, focus restore).
- **Theme customization:** Light/dark appearance mode, accent & surface color presets, existing `TYPOGRAPHY_PAIRINGS`, and hero image picker.

### Data Model & API Endpoints

- **Model:** `BoardWebsite` (`backend/src/models/BoardWebsite.js`) — one configuration per board (`boardId` unique), unique lowercase `slug`, `status` (`draft` | `published`), `publishedAt`, `theme`, `sections`, and `imageNotes`.
- `POST /api/v1/boards/:boardId/website` — create draft (auto-generates unique slug; never auto-publishes).
- `GET /api/v1/boards/:boardId/website` — retrieve owner configuration (`Cache-Control: no-store`).
- `PATCH /api/v1/boards/:boardId/website` — update draft config (`409 SLUG_TAKEN` on slug collision).
- `POST /api/v1/boards/:boardId/website/publish` — requires `{ confirmPublic: true }`; leaves `VisionBoard.visibility` unchanged.
- `POST /api/v1/boards/:boardId/website/unpublish` — immediately disables public access (`status: 'draft'`).
- `GET /api/v1/public/websites/:slug` — rate-limited (`60/min` per IP/slug) read-only allowlist DTO served only while `status === 'published'` and parent board is not deleted; excludes `ownerId`, `boardId`, emails, disabled sections, and hidden notes.
- **Public Route:** `/site/:slug` (`WebsitePublicPage.jsx`) with dynamic `<title>`, `<meta name="description">`, semantic landmarks, and clean not-found state for unpublished/missing slugs.

### Manual Browser Verification Checklist (Pending)

Verify at `1440×900`, `1280×800`, `768×1024`, `390×844`, and `375×812` with browser-reported viewport dimensions: open `"Convert to Website"` from `/boards/:boardId` and editor `More` menu, switch all 6 layouts, toggle sections/order, attach image notes, test desktop/mobile preview toggle, save draft, confirm publish modal, copy `/site/:slug`, open public page without auth, test image-note dialog & Escape close, unpublish, and confirm original board remains private and unchanged.

## Production Readiness & Release Checklist (Final Audit)

### Required Environment Variables (names only — never commit values)

- **Backend (Railway):** `NODE_ENV=production`, `PORT` (injected by Railway), `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_ORIGIN` (`https://frontend-plum-zeta-97.vercel.app`), `CLIENT_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_SECRET` (or `CLOUDINARY_API_SECRET`), `CLOUDINARY_UPLOAD_PRESET`, `CLOUDINARY_FOLDER`, `EMAIL_PROVIDER_ENABLED`, `EMAIL_PROVIDER` (`brevo` recommended on Railway), `BREVO_API_KEY`, `EMAIL_FROM`, `AI_ENABLED`, `AI_PROVIDER=openrouter`, `OPEN_ROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL` (optional).
- **Frontend (Vercel):** `VITE_API_BASE_URL` (`https://visioncraft-production-281c3fe8.up.railway.app/api/v1`). No secrets may ever be placed in `VITE_*` variables.

### Credential Rotation Notice

Any credential previously shared in chat or development history (`MONGODB_URI`, `OPEN_ROUTER_API_KEY`, `CLOUDINARY_*`, `SMTP_PASS`, `BREVO_API_KEY`, JWT signing secrets) must be rotated directly in provider dashboards and updated in Railway environment variables before opening the app to external users.

### Non-Destructive Production Smoke Test Commands

```bash
# Liveness & readiness
curl -sS https://visioncraft-production-281c3fe8.up.railway.app/api/v1/health
curl -sS https://visioncraft-production-281c3fe8.up.railway.app/api/v1/health/ready
curl -sS https://visioncraft-production-281c3fe8.up.railway.app/api/v1/ai/status

# Verify CORS rejects untrusted origins (expect HTTP 403)
curl -sSI -H "Origin: https://evil.example.com" https://visioncraft-production-281c3fe8.up.railway.app/api/v1/health

# Verify SPA fallback on Vercel
curl -sS -o /dev/null -w "%{http_code}\n" https://frontend-plum-zeta-97.vercel.app/site/example-check
```

### Known Production Limitations

- **Rate limiting:** `backend/src/middleware/rateLimiter.js` uses a bounded in-memory sliding window (`maxTrackedKeys: 10,000`). Horizontally scaled multi-instance deployments require a shared store (e.g., Redis) and explicit `trust proxy` configuration matching the host proxy hop count.
- **Dependency advisory:** `pnpm audit --recursive` reports 1 low-severity advisory in `quill@2.0.3` (transitive via `react-quill-new`, GHSA-v3m3-f69x-jf25, no upstream patch yet). Rendered rich text passes through allowlist sanitizer `sanitizeRichTextHtml`.
- **Bundle size:** Vite reports chunks `> 500 kB` minified (`index`, `VisionEditorPage`, `BoardWebsiteBuilder`). Consider route/feature profiling before splitting further.
- **Browser responsive QA:** Manual visual verification across `1440×900`, `1280×800`, `768×1024`, `390×844`, and `375×812` remains required before general release.
- **Single `.env`:** Local development uses only gitignored `backend/.env`. Do not introduce `.env.example` or `frontend/.env`.
