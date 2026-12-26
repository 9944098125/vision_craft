---
description: Primary VisionCraft repository instructions for developers and AI coding agents.
---

# VisionCraft Engineering Instructions

VisionCraft is a creative vision board creation platform built as a **pnpm** monorepo with React/Vite (`frontend/`), Express 5 + MongoDB (`backend/`), and a single consolidated environment file (`backend/.env`).

## Workspace Map

- `frontend/` — React 19 + Vite (JavaScript ES6+), Tailwind CSS v4, Redux Toolkit, React Router, Axios, Framer Motion, Lucide React, dnd-kit, html-to-image
- `backend/` — Express 5 (JavaScript ES6+ modules), Mongoose, Zod, `jsonwebtoken`, `bcryptjs`, Cloudinary SDK, OpenRouter AI adapter (`OPEN_ROUTER_API_KEY`)
- `backend/.env` — Single gitignored environment file (loaded by backend; only `VITE_*` vars exposed to Vite via `envDir`)
- `.agents/rules/` — Auto-discovered domain-specific engineering & UX rules (modeled on LensVault)
- `README.md` — Setup, architecture, scripts, and environment reference

## Rule Index (`.agents/rules/`)

| Rule | Trigger | Focus |
| --- | --- | --- |
| `.agents/rules/general-development.md` | `always_on` | ES6+ JS, pnpm boundaries, single `.env`, naming, clean code |
| `.agents/rules/ux-and-interactivity.md` | `always_on` | Studio feel, optimistic UI, keyboard shortcuts, mobile parity, feature UX |
| `.agents/rules/security-and-privacy.md` | `always_on` | User isolation, private/public sharing, auth, upload/export XSS safety |
| `.agents/rules/frontend-development.md` | `model_decision` | React/Vite/Redux/dnd-kit/export engineering patterns |
| `.agents/rules/backend-development.md` | `model_decision` | Express 5 layering, Zod envelopes, conflict-safe autosave, Mongoose |
| `.agents/rules/ai-and-media-integration.md` | `model_decision` | OpenRouter + image-gen adapters, interactive AI UX, Cloudinary lifecycle |
| `.agents/rules/testing-and-code-quality.md` | `model_decision` | Automated checks, coverage goals, UX/interactivity QA checklist |

## Non-Negotiable Priorities

1. **JavaScript ES6+ Consistency**: Keep both apps in clean ES modules; validate boundaries at runtime with Zod. Do not introduce TypeScript unless requested.
2. **Studio-Grade UX & Interactivity**: Every feature delivers immediate feedback, loading skeletons, clear empty/error states, keyboard + touch ergonomics, and smooth reduced-motion-safe interactions.
3. **Strict User Isolation & Sharing Privacy**: Never trust client-supplied `userId`/`ownerId`. Scope every board, goal, scene, and asset query by verified `req.user.id`, and keep boards private by default.
4. **Single `.env` & Zero Secret Leakage**: Maintain only `backend/.env` (never add `.env.example`, `.env.production`, or `.env.test`). Never expose non-`VITE_` secrets to `frontend/dist/` or logs.
5. **Honest, Provider-Independent AI & Media**: Route AI through `backend/src/integrations/ai/` (OpenRouter primary) and media through `backend/src/integrations/cloudinary/`. Never fabricate AI responses or mock unconfigured integrations as connected.
6. **Safe Exports & Uploads**: Validate uploaded images strictly and escape all dynamic content in standalone HTML exports to prevent XSS.
