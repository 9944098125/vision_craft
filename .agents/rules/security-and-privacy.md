---
description: Security, authentication, user isolation, board sharing privacy, upload/export XSS safety, and secret hygiene rules for VisionCraft.
trigger: always_on
---

# Security and Privacy Rules

## Strict User Isolation & Authorization

- Every user-owned resource (`Board`, `Goal`, `Scene`, `Asset`, `Template` customization, `ShareLink`) must store and index `ownerId`.
- Derive `ownerId` exclusively from verified JWT auth context (`req.user.id`). Never trust `userId` or `ownerId` supplied in request bodies, query params, or custom headers.
- Every read, update, and delete query must scope by `ownerId` and verify parent board ownership before creating or modifying nested goals, scenes, or board elements.
- Never leak sensitive fields: store `passwordHash` with `select: false` and strip it (plus internal tokens/hashes) in `toJSON` / `toObject` transforms.

## Public vs. Private Board Sharing

- Boards default to **private** (`visibility: 'private'`).
- Public access is granted **only** when a board is explicitly published/shared with `visibility: 'public'` and accessed via its dedicated share slug/token.
- Public board endpoints must return a strict allowlist of display fields (title, theme, canvas layout, public-safe image URLs) — never expose owner email, private reflection answers, draft revisions, or internal IDs unnecessarily.
- Revoking or switching a board back to private must invalidate public access immediately.

## Authentication & Secret Hygiene

- Hash passwords with **bcryptjs** using an appropriate salt cost factor.
- Sign and verify JWTs with **jsonwebtoken** using separate `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values with explicit expirations (`JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`).
- Store refresh tokens in `HttpOnly`, `SameSite`, and `Secure` (in production) cookies, and rotate/revoke them cleanly on refresh and logout.
- Keep all secrets exclusively in the single gitignored `backend/.env`. Never expose `MONGODB_URI`, JWT secrets, `OPEN_ROUTER_API_KEY`, or `CLOUDINARY_SECRET` in frontend code, `VITE_*` variables, API responses, or logs.

## Input, Upload & Export Safety

- Sanitize and validate all user input with Zod before persistence.
- Validate uploaded image files strictly (MIME allowlist, size limits, safe generated public IDs). Reject SVG/HTML uploads unless explicitly sanitized, to prevent stored XSS.
- **Standalone HTML exports:** Escape all dynamic text/attributes and allowlist image URL schemes (`https:`, `http:`, safe `data:image/*`) so exported `.html` files cannot execute injected `<script>` tags or `javascript:` URLs.
- Protect state-changing cookie-authenticated endpoints against CSRF (strict CORS origins + `SameSite` cookie attributes + origin/CSRF checks).
