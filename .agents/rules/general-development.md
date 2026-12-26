---
description: General JavaScript ES6+, pnpm monorepo structure, single .env rule, naming, and clean code conventions for VisionCraft.
trigger: always_on
---

# General Development Rules

## Language & Stack Discipline

- Write **JavaScript ES6+ modules** (`"type": "module"`) consistently across `frontend/` and `backend/`.
- Do not introduce TypeScript unless explicitly requested — never mix `.js`/`.jsx` and `.ts`/`.tsx` conventions arbitrarily.
- Validate runtime boundaries (environment variables, HTTP request payloads, external API responses) with **Zod** on the backend.

## Monorepo & Package Manager Rules

- Use **pnpm** workspaces exclusively (`pnpm-workspace.yaml`); never commit `package-lock.json` or `yarn.lock`.
- Keep workspace boundaries strict: never import `backend/` code from `frontend/` or vice versa. Communicate exclusively over the versioned REST API (`/api/v1`).
- Keep **one single `.env` file** at `backend/.env` (gitignored). Do **not** create `.env.example`, `.env.production`, `.env.test`, or a separate `frontend/.env`.
  - Backend loads `backend/.env` explicitly in `backend/src/config/env.js`.
  - Frontend reads only `VITE_*` variables from `../backend/.env` via `envDir` and `envPrefix: 'VITE_'` in `frontend/vite.config.js`.

## Naming & Organization

- **React components, layouts, and pages:** `PascalCase` (e.g., `HomePage.jsx`, `ErrorBoundary.jsx`, `StatusBadge.jsx`).
- **Hooks:** `camelCase` starting with `use` (e.g., `useNotification.js`).
- **Services, controllers, middleware, utils, config, tests:** `camelCase` (e.g., `apiClient.js`, `healthController.js`, `errorHandler.js`).
- **Constants & env keys:** `SCREAMING_SNAKE_CASE` (e.g., `HTTP_STATUS`, `API_ENDPOINTS`, `OPEN_ROUTER_API_KEY`).
- Organize future domain logic cleanly:
  - Frontend: `frontend/src/features/<feature>/` (`auth`, `discovery`, `boards`, `goals`, `editor`, `media`, `exports`, `sharing`, `ai`).
  - Backend: layered across `routes/`, `controllers/`, `services/`, `models/`, `validators/`, and `integrations/`.

## Clean Code & Dependency Discipline

- Keep functions small, cohesive, and single-purpose with shallow nesting and early returns.
- Never hardcode secrets, credentials, backend URLs, or mock data pretending to be live backend responses.
- Avoid unnecessary abstractions, premature factories, and circular imports.
- Do not add new dependencies unless clearly justified and verified compatible with React 19, Vite 6, Express 5, and pnpm.
- Keep Prettier formatting consistent across all edited files (`pnpm run format:check`).
