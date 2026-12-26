---
description: Product-wide UX craft, interaction feedback, keyboard ergonomics, mobile parity, motion, and accessibility standards across every VisionCraft feature.
trigger: always_on
---

# UX and Interactivity Rules

VisionCraft is a **creative studio**, not a generic admin panel. Every feature should feel calm, tactile, responsive, and rewarding to use on both desktop and mobile.

## Visual Hierarchy & Studio Feel

- Maintain a warm, breathable canvas (`--color-canvas`) with crisp elevated surfaces (`--color-surface`), restrained accent color (`--color-accent`), and `Poppins, sans-serif` typography (weights: `400` thin/light, `600` default, `800` bold).
- Favor clear visual hierarchy, generous spacing, and focused controls over crowded toolbars or wall-of-text forms.
- Show real visual previews (thumbnails, color swatches, live font pairings, board cards) whenever users choose styles, templates, backgrounds, or assets.

## Instant Feedback & Zero Dead States

- Every user action must produce immediate, honest feedback:
  - Use **loading skeletons** matching the final layout shape instead of jarring blank screens or full-page spinners (prevent CLS).
  - Use **optimistic UI updates** for low-risk actions (rename, toggle visibility, reorder, add/delete element) with clean rollback and an error toast if the server rejects.
  - Show a persistent, subtle autosave indicator (`Saving…`, `Saved`, `Offline — retrying`, `Error — retry`) inside the editor.
  - Prefer **Undo toasts** (or quick confirmation for irreversible deletes) over annoying alert dialogs.
  - Never render dead buttons, fake progress bars, or placeholder controls for unimplemented features.
- Design every empty state intentionally: friendly explanation, light visual cue, and one clear primary CTA (plus starter template/example option where helpful).

## Editor Ergonomics & Keyboard-First Controls

- **Direct manipulation:** Smooth drag, resize, rotate, snap-to-grid/alignment guides, layer ordering (bring forward/send back), lock/unlock, duplicate, and inline double-click text editing.
- **Contextual toolbars:** Surface element-specific controls near the active selection so users don't hunt across distant sidebars.
- **Keyboard shortcuts:**
  - `Cmd/Ctrl + Z` — Undo, `Cmd/Ctrl + Shift + Z` / `Cmd/Ctrl + Y` — Redo
  - Arrow keys — nudge selected element (`Shift + Arrow` for larger steps)
  - `Delete` / `Backspace` — remove selected element (when not typing in an input)
  - `Cmd/Ctrl + D` — duplicate selected element
  - `Escape` — cancel active mode, deselect element, or close topmost modal/drawer
  - Provide a discoverable shortcut legend (`?` trigger or compact menu item).
- **Mobile & touch parity:** Use dedicated drag handles so vertical page scrolling isn't hijacked; keep touch targets `>= 44x44px`; collapse sidebars into smooth bottom/side drawers on narrow screens.

## Feature-Specific UX Standards

- **Auth & Onboarding:** Inline real-time validation, password show/hide toggle, clear error recovery, and smooth first-time flow straight into creating a first board.
- **Guided Vision Discovery:** Step-by-step wizard with visible progress, save-and-resume drafts, inspirational starter prompts, and seamless transformation from answers into goals and scenes.
- **Boards, Goals & Themes:** Rich visual cards with cover previews, inline title editing, quick duplicate/delete actions, fast search/filter/sort, and clear link between goals, scenes, and board elements.
- **Personal Image Uploads & Library:** Drag-and-drop dropzone plus click/paste support, instant client-side preview with per-file progress and retry on failure, clear MIME/size validation before uploading, and searchable/filterable library tiles.
- **Templates, Backgrounds & Typography:** Live preview before applying, one-click swap with instant Undo, curated font pairings, and a subtle readability warning when text contrast against a background is low.
- **AI Assistance (Goals, Scenes, Optional Images):** Progressive generating state with cancel support, user-controlled accept / edit / regenerate / discard actions per suggestion, honest disabled/unconfigured messaging when `AI_ENABLED=false`, and graceful fallback on provider timeout/error.
- **Exports (PNG, JPG, HTML):** Live preview before download, format/resolution/quality controls, clear progress feedback, and actionable messaging if a cross-origin image blocks raster export.
- **Public & Private Sharing:** Unmistakable `Private` (default) vs `Public` toggle, one-click copy link with `"Copied!"` confirmation, instant revocation confirmation, and a fast, distraction-free read-only public viewer.

## Motion, Performance & Accessibility

- Use **purposeful, subtle motion** (150–250ms ease-out for controls, light spring feel for card reordering/drops); animate only GPU-friendly `transform` and `opacity`.
- Always honor OS reduced-motion preferences via `<MotionConfig reducedMotion="user">`.
- Keep interactive editor updates smooth at 60fps: avoid re-rendering the entire canvas on every pointer tick or keystroke.
- Never remove focus outlines without a high-contrast visible focus ring (`focus-visible`).
- Announce async state changes (toasts, autosave errors, AI completion) via `aria-live="polite"` / `role="alert"`.
- Ensure dialogs/drawers trap focus, close on `Escape`, and restore focus to the trigger element on close.
