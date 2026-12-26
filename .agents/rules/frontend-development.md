---
description: Frontend engineering conventions for frontend/ (React 19, Vite, Tailwind CSS v4, Redux Toolkit, React Router, Axios, dnd-kit, exports, accessibility).
trigger: model_decision
---

# Frontend Development Rules

## Architecture & Routing

- Keep `frontend/src/` organized by responsibility:
  - `components/common/` — cross-app components (`ErrorBoundary`)
  - `components/ui/` — reusable UI primitives (`StatusBadge`, buttons, modals, drawers, inputs, skeletons)
  - `components/navigation/` — headers, sidebars, footers, shortcut legends
  - `components/feedback/` — toast notifications (supporting optional Undo action), empty/loading/error states
  - `layouts/` — page shells (`MainLayout`, future auth/workspace/editor shells)
  - `pages/` — route-level views composing features
  - `features/` — domain logic (`auth`, `discovery`, `boards`, `goals`, `editor`, `media`, `exports`, `sharing`, `ai`)
- Centralize all routes in `frontend/src/routes/AppRoutes.jsx`, clearly separating:
  - Public routes (landing, read-only public shared boards)
  - Guest-only auth routes (login, register)
  - Protected workspace routes (dashboard, guided discovery, board editor, media library, settings)
- Code-split heavy route bundles (especially the editor, AI panel, and export modules) with `React.lazy` and `Suspense` as features grow.
- Never fabricate backend responses or render dead controls for unimplemented endpoints.

## Styling, Motion & Icons

- Use **Tailwind CSS v4** utility classes and design tokens defined in `frontend/src/styles/index.css`. Avoid inline styles and arbitrary hex values when theme tokens exist (dynamic canvas element coordinates/styles are the valid exception).
- Use **Lucide React** for icons and **Framer Motion** under `<MotionConfig reducedMotion="user">`.
- Keep interactive editor surfaces smooth on both desktop and mobile viewports with generous tap targets (`>= 44px`) and zero horizontal overflow.

## State Management, Optimistic UI & API Access

- Route **every** HTTP call through the single Axios instance in `frontend/src/services/apiClient.js` and domain service modules under `frontend/src/services/`.
- Never hardcode backend URLs in components — read `API_BASE_URL` from `frontend/src/constants/api.js` (`import.meta.env.VITE_API_BASE_URL`).
- Support `AbortController` signals on fetch/search/AI requests so stale responses never overwrite newer state and users can cancel slow operations.
- Never access backend secrets or non-`VITE_` env vars from frontend code.
- Use **Redux Toolkit** (`frontend/src/store/`) for shared client state:
  - Global app/connectivity state (`appSlice`)
  - Notification queue (`notificationSlice` via `useNotification`, extensible with action callbacks like Undo)
  - Future domain slices (`auth`, `boards`, `editor` with bounded immutable undo/redo history)
- Keep autosave debounced, idempotent, conflict-aware (e.g., revision/updatedAt tracking), and visibly surfaced (`saving` / `saved` / `error`) so users never lose work silently.

## Editor, Drag-and-Drop & Exports

- Build interactive drag-and-drop interactions with **@dnd-kit** (`core`, `sortable`, `utilities`) keeping board elements as serializable JSON data (position, size, z-index, rotation, opacity, typography, background, goal/scene link).
- Implement **undo/redo** using bounded, immutable history snapshots (or patches) of serializable board state rather than mutating DOM nodes directly.
- Implement **PNG/JPG exports** via `html-to-image` ensuring CORS-safe image loading, live preview, resolution/quality choices, and actionable failure states when an external image taints the canvas.
- Implement **standalone HTML exports** by escaping all user-provided text, goal descriptions, and attributes to prevent XSS in downloaded files.
- Reserve image box dimensions (`width`/`height` or `aspect-ratio`) to eliminate layout shift while images load.

## Accessibility & Error Recovery

- Use semantic landmarks (`header`, `main`, `nav`, `footer`) and logical heading hierarchy.
- Provide explicit `aria-label` attributes for icon-only buttons, keyboard alternatives for canvas reordering/nudging, focus trapping + `Escape` handling in modals/drawers, and `role="status"` / `role="alert"` for async feedback.
- Pair every recoverable error state with a clear retry or navigation action.
