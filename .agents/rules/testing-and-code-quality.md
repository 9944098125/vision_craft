---
description: Testing, linting, formatting, bundle secret checks, UX/interactivity QA, and quality verification rules for VisionCraft.
trigger: model_decision
---

# Testing and Code Quality Rules

## Automated Verification Checks

Every significant change must pass:

1. `pnpm run lint` — ESLint across `frontend/src` and `backend/src` (zero errors).
2. `pnpm run format:check` — Prettier formatting check across source and config files.
3. `pnpm run test` — backend unit & integration tests via Node's built-in test runner (`node --test`).
4. `pnpm run build` — production Vite build (`frontend/dist/`).

When introducing or changing environment variables, verify that **no** backend secret values appear inside `frontend/dist/`.

## Test Design Conventions

- Keep unit and API tests fast and deterministic under `backend/src/tests/`.
- Use **Supertest** against `createApp()` (from `backend/src/app.js`) so HTTP routes, Zod validation, CORS, and error envelopes are tested without opening hardcoded ports.
- Test both happy paths and failure envelopes (`400`/`401`/`403`/`404`/`409`/`422`/`503`).
- Never silently swallow errors in tests or rely on live paid AI API calls in automated suites — mock provider adapters cleanly.

## Required Coverage as Features Are Built

- **Authentication & Sessions:** invalid payloads, duplicate registration, wrong credentials, expired/malformed JWTs, refresh rotation, logout revocation, cookie flags.
- **User Isolation:** explicitly prove User A cannot read, edit, export, share, or delete User B's boards, goals, scenes, or assets.
- **Sharing Permissions:** private boards return `403`/`404` publicly; published boards expose only allowlisted fields; revoking a share link blocks access immediately.
- **Media & Deletion:** upload MIME/size rejection, Cloudinary failure handling, and cascading cleanup when boards or assets are deleted.
- **Editor & Exports:** serializable board schema validation, autosave conflict (`409`) handling, undo/redo invariants, and XSS escaping in standalone HTML exports.
- **AI Integration:** disabled/unconfigured `503` handling, Zod validation of malformed model outputs, timeout/cancellation handling, and prompt-injection delimiters.

## UX & Interactivity QA Checklist (Manual or Browser)

Before declaring a UI feature complete, verify:

- Loading skeletons, empty states (with clear CTA), and recoverable error states all render cleanly.
- Interactive controls work via both **mouse/touch** and **keyboard** (focus ring visible, `Escape` closes dialogs/drawers, shortcuts do not fire while typing in inputs).
- Desktop and mobile viewports have zero horizontal overflow and comfortable touch targets (`>= 44px`).
- Optimistic updates roll back cleanly on simulated API failure, and Undo toasts restore state accurately.
- Motion stays subtle and respects `prefers-reduced-motion`.

## Honest Reporting

- Report exact command results, skipped checks (e.g., if MongoDB URI or live credentials are unset), and any local environment blockers clearly.
- Never claim an external service, database connection, or test passed unless it was actually executed and verified.
