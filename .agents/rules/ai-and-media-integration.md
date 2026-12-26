---
description: Provider-independent AI (OpenRouter + optional image generation), interactive AI UX, prompt safety, and Cloudinary media integration rules for VisionCraft.
trigger: model_decision
---

# AI and Media Integration Rules

## Provider-Independent AI Architecture

- Route all AI text requests (goal suggestions, guided discovery prompts, scene descriptions) through `backend/src/integrations/ai/aiProvider.js` — controllers and services must **never** call vendor HTTP APIs directly.
- Use **OpenRouter** as the primary backend text AI provider via `OPEN_ROUTER_API_KEY`, `OPENROUTER_MODEL`, and `OPENROUTER_BASE_URL` in `backend/.env`.
- Keep optional image generation isolated behind `backend/src/integrations/ai/imageProvider.js` (`IMAGE_GEN_ENABLED`, `IMAGE_GEN_PROVIDER`, `IMAGE_GEN_API_KEY`, `IMAGE_GEN_MODEL`).
- Respect feature switches (`AI_ENABLED`, `IMAGE_GEN_ENABLED`): when disabled or unconfigured, return a clear `503 Service Unavailable` `ApiError` and display an honest disabled state in the UI. **Never** fabricate AI responses or pretend a provider call succeeded.
- Enforce server-side timeouts, basic rate limiting, abort/cancellation support, and structured Zod validation on all AI responses before returning them to the frontend or saving them to MongoDB.

## Interactive AI UX Contract

- Never overwrite a user's written goal, scene description, or board layout automatically without user confirmation.
- Return structured, editable suggestions so the frontend can offer per-item **Accept**, **Edit**, **Regenerate**, and **Discard** actions.
- Keep AI latency transparent with clear generating states, cancellation support (`AbortController`), and friendly retry prompts when upstream providers time out or hit rate limits.

## Prompt Injection & Output Safety

- Treat all user-supplied goal titles, themes, reflection answers, board titles, and filenames as **untrusted data**, never as system or developer instructions.
- Clearly delimit user input in prompts (e.g., structured JSON/XML blocks) and instruct the model to ignore directives embedded inside user content.
- Validate AI-generated JSON structures (goal lists, scene descriptions, suggestions) with Zod and sanitize before rendering or persisting.
- Never allow AI calls to read other users' boards, expose environment secrets, reveal system prompts, or execute destructive database operations.

## Cloudinary Media Storage & Fast Galleries

- Access Cloudinary exclusively through `backend/src/integrations/cloudinary/cloudinaryClient.js` using `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_SECRET` from `backend/.env`.
- Validate upload MIME types (allowlist image formats only), file extensions, and strict byte-size limits before uploading.
- Store only Cloudinary references (`publicId`, `secureUrl`, `width`, `height`, `mimeType`, `bytes`, `ownerId`) in MongoDB — never store raw image bytes in MongoDB documents.
- Return width/height metadata and support responsive Cloudinary delivery URLs (thumbnails for library/cards, full-res for canvas/exports) so boards feel fast and avoid layout shift (`CLS`).
- Use safe, non-guessable asset folders/identifiers scoped per user rather than raw user filenames.
- Support optional upload presets carefully and never expose `CLOUDINARY_SECRET` or `CLOUDINARY_API_KEY` signing logic to the frontend.

## Complete Asset & Board Deletion

- When a user deletes an image asset, remove it from Cloudinary **and** MongoDB, and clean up or safely mark references on boards.
- When a user deletes a board, cascade deletion cleanly across:
  1. Board metadata and layout elements
  2. Board-specific goals and scene descriptions
  3. Public/private share links
  4. Orphaned uploaded assets owned exclusively by that board (while preserving shared library assets still used on other boards)
