---
description: Backend engineering conventions for backend/ (Express 5, Mongoose, Zod validation, response envelopes, UX-friendly APIs, integrations, graceful shutdown).
trigger: model_decision
---

# Backend Development Rules

## Layered Architecture & Separation of Concerns

- Keep `backend/src/app.js` (Express app assembly, testable via Supertest without listening) separate from `backend/src/server.js` (DB startup, HTTP listener, `SIGINT`/`SIGTERM` graceful shutdown).
- Maintain clear layer responsibilities:
  - `routes/` — HTTP route definitions and middleware attachment (mounted under `/api/v1`)
  - `controllers/` — extract validated inputs, invoke services, send formatted HTTP responses; **never** invoke Mongoose directly
  - `services/` — business logic, ownership checks, orchestration across models and integrations
  - `models/` — Mongoose schemas, indexes, transforms, and query helpers
  - `validators/` — Zod schemas for `body`, `query`, and `params`
  - `integrations/` — vendor-isolated adapters (Cloudinary, OpenRouter AI text, optional image generation)
- Wrap async route handlers with `asyncHandler` and rely on centralized error middleware.

## Environment, Validation & UX-Friendly API Envelopes

- Load and validate environment variables exclusively through `backend/src/config/env.js` (Zod schema reading the single `backend/.env`).
  - Development/test allow missing DB/JWT secrets with explicit startup warnings.
  - Production (`NODE_ENV=production`) must fail fast when required variables (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) are missing.
- Validate every incoming request (`params`, `query`, `body`) with Zod using `backend/src/middleware/validate.js` before reaching controllers.
- Return consistent JSON envelopes using helpers in `backend/src/utils/apiResponse.js`:
  - Success: `{ success: true, message, data, meta }`
  - Error: `{ success: false, message, errors }`
- Craft human-readable `message` and field-level `errors` entries (`{ location, field, message }`) so the frontend can display inline form errors immediately without fragile string parsing.
- Throw `ApiError` with status codes from `HTTP_STATUS` (`backend/src/constants/httpStatus.js`).
- Let `errorHandler` normalize `ApiError`, `ZodError`, invalid JSON payloads, Mongoose `CastError`, and duplicate-key (`11000`) errors without leaking stack traces or internal details in production.

## UX-Enabling API Design

- Keep list endpoints fast and lean using Mongoose `.select()` projections and pagination/sorting/filtering metadata inside `meta` (`page`, `limit`, `total`, `hasMore`).
- Design **autosave** endpoints to be fast, idempotent, and conflict-safe (accept a client `revision` / `updatedAt` check and return `409 Conflict` with the latest server timestamp/version instead of silently overwriting newer edits).
- Support bulk/batch ordering updates where appropriate (e.g., reordering multiple board elements or goals in one round trip) for snappy drag-and-drop UX.
- Return complete saved metadata (including image dimensions and aspect ratio) so the frontend can update UI instantly without an extra refetch.

## Mongoose, Ownership & Performance

- Define explicit Mongoose schemas with `timestamps: true`, deliberate indexes (never duplicate unique indexes), and safe `toJSON` / `toObject` transforms.
- Never trust client-supplied `userId` or `ownerId` in request bodies, query strings, or headers — derive ownership solely from verified JWT auth context.
- Scope every user-owned read, update, and delete query (boards, goals, scenes, assets, uploads) by `ownerId`.
- Separate public share lookups by an explicit `visibility: 'public'` + unguessable `shareSlug` / `shareToken` check, returning only public-safe board fields (never private notes or owner credentials).

## Security & Logging

- Apply `helmet`, strict `cors` (using `env.clientOrigins` from `CLIENT_ORIGIN`), JSON payload size limits, and rate limiting on auth, upload, and AI routes.
- Route logs through `backend/src/config/logger.js` and never log secrets (`OPEN_ROUTER_API_KEY`, `CLOUDINARY_SECRET`, JWT secrets, `MONGODB_URI`), `Authorization` headers, cookies, or raw user upload buffers.
- Keep integration status endpoints (like `/api/v1/health`) strictly honest about whether MongoDB, Cloudinary, and AI providers are configured and enabled.
