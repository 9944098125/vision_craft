import crypto from 'node:crypto';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { SUPPORTED_COLOR_PALETTES } from '../constants/designOptions.js';
import { normalizeWebsiteSlug, sanitizeExternalUrl } from '../constants/website.js';
import { BoardWebsite, MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';

function stripHtml(value = '') {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeImageUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//')) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? trimmed : null;
  } catch {
    return null;
  }
}

async function getOwnedBoardOrThrow(boardId, ownerId) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  }).lean();
  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found.', [], 'BOARD_NOT_FOUND');
  }
  return board;
}

async function loadBoardAssetsMap(board) {
  const ids = new Set();
  for (const el of board.elements || []) {
    if (el.assetId) ids.add(String(el.assetId));
  }
  if (board.canvasSettings?.backgroundImageAssetId) {
    ids.add(String(board.canvasSettings.backgroundImageAssetId));
  }
  if (!ids.size) return new Map();

  const assets = await MediaAsset.find({ _id: { $in: [...ids] }, owner: board.owner })
    .select('_id secureUrl previewUrl altText')
    .lean();
  return new Map(assets.map((a) => [String(a._id), a]));
}

async function generateUniqueSlug(baseTitle) {
  const base = normalizeWebsiteSlug(baseTitle);
  const exists = await BoardWebsite.exists({ slug: base });
  if (!exists) return base;

  for (let i = 0; i < 6; i += 1) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const candidate = `${base.slice(0, 58)}-${suffix}`;
    if (!(await BoardWebsite.exists({ slug: candidate }))) return candidate;
  }
  return `${base.slice(0, 52)}-${crypto.randomBytes(4).toString('hex')}`;
}

function extractBoardGalleryImages(board, assetsById) {
  return (board.elements || [])
    .filter((el) => el.type === 'image' && !el.hidden && !el.metadata?.assetRemoved)
    .map((el) => {
      const asset = el.assetId ? assetsById.get(String(el.assetId)) : null;
      const url = safeImageUrl(asset?.previewUrl || asset?.secureUrl || el.content?.url || '');
      if (!url) return null;
      return {
        elementId: String(el.id),
        assetId: el.assetId ? String(el.assetId) : null,
        url,
        alt: stripHtml(el.content?.alt || asset?.altText || el.metadata?.label || 'Vision image'),
        label: stripHtml(el.metadata?.label || ''),
      };
    })
    .filter(Boolean);
}

function buildDefaultWebsiteFields(board, themes, assetsById) {
  const palette =
    SUPPORTED_COLOR_PALETTES.find((p) => p.id === board.designSettings?.paletteId) ||
    SUPPORTED_COLOR_PALETTES[0];
  const images = extractBoardGalleryImages(board, assetsById);
  const firstImage = images[0] || null;
  const textHighlights = (board.elements || [])
    .filter((el) => el.type === 'text' && !el.hidden)
    .map((el) => stripHtml(el.content?.text || ''))
    .filter((t) => t.length >= 4 && t.length <= 180);

  const descriptionText = stripHtml(board.description || '');

  const sections = [
    {
      id: 'sec-hero',
      type: 'hero',
      enabled: true,
      order: 0,
      title: stripHtml(board.title || 'My Vision').slice(0, 120),
      description:
        descriptionText.slice(0, 300) ||
        'A personal roadmap bringing goals, focus, and visual inspiration into one place.',
    },
    {
      id: 'sec-about',
      type: 'about',
      enabled: Boolean(descriptionText),
      order: 1,
      title: 'About this vision',
      description: descriptionText.slice(0, 1200),
    },
    {
      id: 'sec-goals',
      type: 'goals',
      enabled: themes.length > 0,
      order: 2,
      title: 'Goals & focus areas',
      description: 'Key aspirations guiding this vision board.',
    },
    {
      id: 'sec-gallery',
      type: 'gallery',
      enabled: images.length > 0,
      order: 3,
      title: 'Visual inspiration',
      description: 'Select any image to read its attached note.',
    },
    {
      id: 'sec-milestones',
      type: 'milestones',
      enabled: themes.some((t) => t.measurableOutcome || t.targetDate),
      order: 4,
      title: 'Milestones ahead',
      description: 'Checkpoints to notice steady progress over time.',
    },
    {
      id: 'sec-affirmations',
      type: 'affirmations',
      enabled: themes.some((t) => t.affirmation) || textHighlights.length > 0,
      order: 5,
      title: 'Words to return to',
      description: '',
    },
    {
      id: 'sec-closing',
      type: 'closing',
      enabled: true,
      order: 6,
      title: 'Looking ahead',
      description: 'One intentional step at a time.',
    },
  ];

  const imageNotes = images.map((img, idx) => ({
    id: `note-${idx + 1}-${img.elementId.slice(0, 16)}`,
    elementId: img.elementId,
    assetId: img.assetId || null,
    title: img.label || `Image ${idx + 1}`,
    description: '',
    relatedGoal: '',
    externalLink: null,
    visible: true,
  }));

  return {
    title: stripHtml(board.title || 'My Vision').slice(0, 120),
    subtitle: descriptionText.slice(0, 300),
    layout: 'editorial',
    theme: {
      mode: 'light',
      primaryColor: board.designSettings?.accentColor || palette.accent || '#9A5B32',
      backgroundColor: board.canvasSettings?.backgroundColor || palette.bg || '#FAF8F5',
      fontPairing: 'studio-sans',
      heroImageElementId: firstImage?.elementId || null,
      heroImageAssetId: firstImage?.assetId || null,
    },
    sections,
    imageNotes,
  };
}

function buildContentPayload(board, themes, assetsById, websiteDoc) {
  const images = extractBoardGalleryImages(board, assetsById);
  const notesByEl = new Map((websiteDoc.imageNotes || []).map((n) => [String(n.elementId), n]));

  const gallery = images.map((img) => {
    const note = notesByEl.get(img.elementId);
    const showNote = Boolean(note && note.visible !== false);
    return {
      elementId: img.elementId,
      url: img.url,
      alt: img.alt,
      note: showNote
        ? {
            id: note.id,
            title: stripHtml(note.title || ''),
            description: stripHtml(note.description || ''),
            relatedGoal: stripHtml(note.relatedGoal || ''),
            externalLink: sanitizeExternalUrl(note.externalLink),
          }
        : null,
    };
  });

  const goals = themes.map((t) => ({
    title: stripHtml(t.name || t.goal || ''),
    description: stripHtml(t.goalDescription || t.description || ''),
    category: t.category === 'Custom' && t.customCategoryName ? t.customCategoryName : t.category,
    priority: t.priority || 'medium',
    status:
      t.status === 'completed' ? 'completed' : t.status === 'active' ? 'in_progress' : 'planned',
  }));

  const milestones = themes
    .filter((t) => t.measurableOutcome || t.targetDate)
    .map((t) => ({
      title: stripHtml(t.name || ''),
      description: stripHtml(t.measurableOutcome || ''),
      targetDate: t.targetDate ? new Date(t.targetDate).toISOString().slice(0, 10) : null,
    }));

  const textHighlights = (board.elements || [])
    .filter((el) => el.type === 'text' && !el.hidden)
    .map((el) => stripHtml(el.content?.text || ''))
    .filter((t) => t.length >= 6 && t.length <= 200)
    .slice(0, 6);

  const affirmations = [
    ...themes.map((t) => stripHtml(t.affirmation || '')).filter(Boolean),
    ...(themes.some((t) => t.affirmation) ? [] : textHighlights.slice(0, 4)),
  ].slice(0, 8);

  const heroMatch =
    images.find((img) => img.elementId === websiteDoc.theme?.heroImageElementId) ||
    images[0] ||
    null;

  return {
    gallery,
    goals,
    milestones,
    affirmations,
    heroImageUrl: heroMatch?.url || null,
    heroImageAlt: heroMatch?.alt || websiteDoc.title,
  };
}

function serializeOwnerWebsite(websiteDoc, board, themes, assetsById) {
  const plain = websiteDoc.toObject ? websiteDoc.toObject() : websiteDoc;
  return {
    website: {
      id: String(plain._id),
      slug: plain.slug,
      title: plain.title,
      subtitle: plain.subtitle,
      layout: plain.layout,
      theme: plain.theme,
      sections: [...(plain.sections || [])].sort((a, b) => a.order - b.order),
      imageNotes: (plain.imageNotes || []).map((n) => ({
        ...n,
        assetId: n.assetId ? String(n.assetId) : null,
      })),
      status: plain.status,
      publishedAt: plain.publishedAt || null,
      updatedAt: plain.updatedAt,
      createdAt: plain.createdAt,
    },
    content: buildContentPayload(board, themes, assetsById, plain),
  };
}

export async function createBoardWebsite({ boardId, ownerId, body = {} }) {
  const board = await getOwnedBoardOrThrow(boardId, ownerId);
  const existing = await BoardWebsite.exists({ boardId: board._id });
  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'A website configuration already exists for this board.',
      [],
      'WEBSITE_EXISTS'
    );
  }

  let slug;
  if (body.slug) {
    const taken = await BoardWebsite.exists({ slug: body.slug });
    if (taken) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'That website URL slug is already taken. Choose another one.',
        [{ field: 'slug', message: 'Slug already in use' }],
        'SLUG_TAKEN'
      );
    }
    slug = body.slug;
  } else {
    slug = await generateUniqueSlug(body.title || board.title);
  }

  const [themes, assetsById] = await Promise.all([
    VisionTheme.find({ board: board._id, owner: ownerId, status: { $ne: 'archived' } })
      .sort({ position: 1 })
      .lean(),
    loadBoardAssetsMap(board),
  ]);

  const defaults = buildDefaultWebsiteFields(board, themes, assetsById);
  const website = await BoardWebsite.create({
    boardId: board._id,
    ownerId,
    slug,
    title: body.title || defaults.title,
    subtitle: body.subtitle !== undefined ? body.subtitle : defaults.subtitle,
    layout: body.layout || defaults.layout,
    theme: { ...defaults.theme, ...(body.theme || {}) },
    sections: body.sections || defaults.sections,
    imageNotes: (body.imageNotes || defaults.imageNotes).map((n) => ({
      ...n,
      externalLink: sanitizeExternalUrl(n.externalLink),
    })),
    // Never auto-publish on creation
    status: 'draft',
    publishedAt: null,
  });

  return serializeOwnerWebsite(website, board, themes, assetsById);
}

export async function getOwnerBoardWebsite({ boardId, ownerId }) {
  const board = await getOwnedBoardOrThrow(boardId, ownerId);
  const website = await BoardWebsite.findOne({ boardId: board._id, ownerId });
  if (!website) {
    return { website: null, content: null };
  }
  const [themes, assetsById] = await Promise.all([
    VisionTheme.find({ board: board._id, owner: ownerId, status: { $ne: 'archived' } })
      .sort({ position: 1 })
      .lean(),
    loadBoardAssetsMap(board),
  ]);
  return serializeOwnerWebsite(website, board, themes, assetsById);
}

export async function updateBoardWebsite({ boardId, ownerId, body }) {
  const board = await getOwnedBoardOrThrow(boardId, ownerId);
  const website = await BoardWebsite.findOne({ boardId: board._id, ownerId });
  if (!website) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Website configuration not found for this board.',
      [],
      'WEBSITE_NOT_FOUND'
    );
  }

  if (body.slug && body.slug !== website.slug) {
    const taken = await BoardWebsite.exists({ slug: body.slug, _id: { $ne: website._id } });
    if (taken) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'That website URL slug is already taken. Choose another one.',
        [{ field: 'slug', message: 'Slug already in use' }],
        'SLUG_TAKEN'
      );
    }
    website.slug = body.slug;
  }

  if (body.title !== undefined) website.title = body.title;
  if (body.subtitle !== undefined) website.subtitle = body.subtitle;
  if (body.layout !== undefined) website.layout = body.layout;
  if (body.theme !== undefined) {
    const currentTheme = website.theme?.toObject ? website.theme.toObject() : website.theme || {};
    website.theme = { ...currentTheme, ...body.theme };
  }
  if (body.sections !== undefined) website.sections = body.sections;
  if (body.imageNotes !== undefined) {
    website.imageNotes = body.imageNotes.map((n) => ({
      ...n,
      externalLink: sanitizeExternalUrl(n.externalLink),
    }));
  }

  await website.save();

  const [themes, assetsById] = await Promise.all([
    VisionTheme.find({ board: board._id, owner: ownerId, status: { $ne: 'archived' } })
      .sort({ position: 1 })
      .lean(),
    loadBoardAssetsMap(board),
  ]);
  return serializeOwnerWebsite(website, board, themes, assetsById);
}

export async function publishBoardWebsite({ boardId, ownerId }) {
  const board = await getOwnedBoardOrThrow(boardId, ownerId);
  const website = await BoardWebsite.findOne({ boardId: board._id, ownerId });
  if (!website) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Create a website draft before publishing.',
      [],
      'WEBSITE_NOT_FOUND'
    );
  }
  website.status = 'published';
  website.publishedAt = new Date();
  await website.save();

  // Original board visibility is intentionally NEVER modified here.
  const [themes, assetsById] = await Promise.all([
    VisionTheme.find({ board: board._id, owner: ownerId, status: { $ne: 'archived' } })
      .sort({ position: 1 })
      .lean(),
    loadBoardAssetsMap(board),
  ]);
  return serializeOwnerWebsite(website, board, themes, assetsById);
}

export async function unpublishBoardWebsite({ boardId, ownerId }) {
  const board = await getOwnedBoardOrThrow(boardId, ownerId);
  const website = await BoardWebsite.findOne({ boardId: board._id, ownerId });
  if (!website) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Website configuration not found.',
      [],
      'WEBSITE_NOT_FOUND'
    );
  }
  website.status = 'draft';
  website.publishedAt = null;
  await website.save();

  const [themes, assetsById] = await Promise.all([
    VisionTheme.find({ board: board._id, owner: ownerId, status: { $ne: 'archived' } })
      .sort({ position: 1 })
      .lean(),
    loadBoardAssetsMap(board),
  ]);
  return serializeOwnerWebsite(website, board, themes, assetsById);
}

/**
 * Returns a strict public read-only allowlist DTO ONLY for published websites
 * whose parent board is not deleted. Never exposes ownerId, boardId, email,
 * disabled sections, or hidden image notes.
 */
export async function getPublicWebsiteBySlug(slug) {
  const website = await BoardWebsite.findOne({
    slug: String(slug || '').toLowerCase(),
    status: 'published',
  }).lean();

  if (!website) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Website not found.', [], 'WEBSITE_NOT_FOUND');
  }

  const board = await VisionBoard.findOne({
    _id: website.boardId,
    owner: website.ownerId,
    status: { $ne: 'deleted' },
  }).lean();

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Website not found.', [], 'WEBSITE_NOT_FOUND');
  }

  const [themes, assetsById] = await Promise.all([
    VisionTheme.find({ board: board._id, owner: board.owner, status: { $ne: 'archived' } })
      .sort({ position: 1 })
      .lean(),
    loadBoardAssetsMap(board),
  ]);

  const content = buildContentPayload(board, themes, assetsById, website);
  const enabledSections = [...(website.sections || [])]
    .filter((s) => s.enabled !== false)
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      id: s.id,
      type: s.type,
      order: s.order,
      title: stripHtml(s.title || ''),
      description: stripHtml(s.description || ''),
    }));

  return {
    slug: website.slug,
    title: stripHtml(website.title || ''),
    subtitle: stripHtml(website.subtitle || ''),
    layout: website.layout,
    theme: {
      mode: website.theme?.mode === 'dark' ? 'dark' : 'light',
      primaryColor: website.theme?.primaryColor || '#9A5B32',
      backgroundColor: website.theme?.backgroundColor || '#FAF8F5',
      fontPairing: website.theme?.fontPairing || 'studio-sans',
    },
    sections: enabledSections,
    content,
    publishedAt: website.publishedAt,
  };
}
