import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { DEFAULT_TARGET_YEAR } from '../constants/domain.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { SYSTEM_TEMPLATES, toTemplateSummary } from '../constants/systemTemplates.js';
import { MediaAsset, Template, VisionBoard } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationResult, parsePagination } from '../utils/pagination.js';

function toSlug(name) {
  const base = String(name || 'template')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return `${base || 'template'}-${crypto.randomBytes(3).toString('hex')}`;
}

function isObjectId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || '')) && /^[a-f0-9]{24}$/i.test(String(id));
}

function cloneElementsWithFreshIds(elements = [], validAssetIdSet = new Set()) {
  return [...elements]
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .map((raw, index) => {
      const el = raw.toObject ? raw.toObject() : { ...raw };
      const isImage = el.type === 'image';
      const safeAssetId =
        isImage && el.assetId && validAssetIdSet.has(String(el.assetId)) ? el.assetId : null;

      return {
        id: `el-${crypto.randomUUID().slice(0, 12)}`,
        type: el.type,
        x: Math.round(el.x),
        y: Math.round(el.y),
        width: Math.max(1, Math.round(el.width)),
        height: Math.max(1, Math.round(el.height)),
        rotation: el.rotation || 0,
        zIndex: index,
        opacity: el.opacity ?? 1,
        locked: false,
        hidden: Boolean(el.hidden),
        assetId: safeAssetId,
        themeId: null, // Never carry theme links across unrelated boards
        content: {
          ...(el.content || {}),
          url: '', // Always resolved from owned MediaAsset on editor read
        },
        styles: { ...(el.styles || {}) },
        metadata: {
          ...(el.metadata || {}),
          assetRemoved: false,
        },
      };
    });
}

function derivePalette(canvas, elements) {
  const colors = new Set();
  if (canvas?.backgroundColor) colors.add(canvas.backgroundColor);
  for (const el of elements) {
    if (el.styles?.backgroundColor && el.styles.backgroundColor !== 'transparent') {
      colors.add(el.styles.backgroundColor);
    }
    if (el.styles?.color && el.styles.color !== 'transparent') {
      colors.add(el.styles.color);
    }
    if (colors.size >= 4) break;
  }
  return [...colors].slice(0, 4);
}

export function listSystemTemplates({ query }) {
  const { page, limit, skip } = parsePagination({ page: query.page, limit: query.limit });
  let list = [...SYSTEM_TEMPLATES];

  if (query.category) {
    list = list.filter((tpl) => tpl.category === query.category);
  }
  if (query.featured !== undefined) {
    list = list.filter((tpl) => Boolean(tpl.isFeatured) === query.featured);
  }
  if (query.search) {
    const q = query.search.toLowerCase();
    list = list.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        (tpl.tags || []).some((tag) => tag.toLowerCase().includes(q))
    );
  }

  switch (query.sort) {
    case 'alpha_asc':
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'alpha_desc':
      list.sort((a, b) => b.name.localeCompare(a.name));
      break;
    case 'newest':
      list.reverse();
      break;
    case 'featured':
    default:
      list.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
      break;
  }

  const totalItems = list.length;
  const items = list.slice(skip, skip + limit).map(toTemplateSummary);
  return buildPaginationResult({ items, page, limit, totalItems });
}

export async function listPersonalTemplates({ ownerId, query }) {
  const { page, limit, skip } = parsePagination({ page: query.page, limit: query.limit });
  const filter = { owner: ownerId, isActive: true };

  if (query.category) filter.category = query.category;
  if (query.search) {
    const pattern = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }, { tags: pattern }];
  }

  const sortSpec =
    query.sort === 'alpha_asc'
      ? { name: 1 }
      : query.sort === 'alpha_desc'
        ? { name: -1 }
        : { updatedAt: -1 };

  const [docs, totalItems] = await Promise.all([
    Template.find(filter).sort(sortSpec).skip(skip).limit(limit),
    Template.countDocuments(filter),
  ]);

  return buildPaginationResult({
    items: docs.map((doc) => toTemplateSummary(doc.toObject())),
    page,
    limit,
    totalItems,
  });
}

export async function getTemplateById({ templateId, ownerId }) {
  const systemMatch = SYSTEM_TEMPLATES.find(
    (tpl) => tpl.id === templateId || tpl.slug === templateId
  );
  if (systemMatch) {
    return {
      ...systemMatch,
      isSystem: true,
      elementCount: systemMatch.elements.length,
    };
  }

  if (!isObjectId(templateId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Template not found', [], ERROR_CODES.NOT_FOUND);
  }

  const personal = await Template.findOne({
    _id: templateId,
    owner: ownerId,
    isActive: true,
  });

  if (!personal) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Template not found', [], ERROR_CODES.NOT_FOUND);
  }

  const obj = personal.toObject();
  return {
    ...obj,
    id: String(obj._id),
    isSystem: false,
    elementCount: obj.elements.length,
  };
}

export async function createPersonalTemplate({ ownerId, payload }) {
  const validAssetIds = new Set();

  if (payload.includeOwnedImages) {
    const requested = [
      ...new Set(
        [
          payload.canvasSettings.backgroundImageAssetId
            ? String(payload.canvasSettings.backgroundImageAssetId)
            : null,
          ...payload.elements
            .filter((el) => el.type === 'image' && el.assetId)
            .map((el) => String(el.assetId)),
        ].filter(Boolean)
      ),
    ];

    if (requested.length > 0) {
      const owned = await MediaAsset.find({
        _id: { $in: requested },
        owner: ownerId,
        deleteStatus: 'active',
      })
        .select('_id')
        .lean();

      if (owned.length !== requested.length) {
        throw new ApiError(
          HTTP_STATUS.NOT_FOUND,
          'One or more media assets could not be found in your library.',
          [],
          ERROR_CODES.NOT_FOUND
        );
      }
      for (const a of owned) validAssetIds.add(String(a._id));
    }
  }

  const sanitizedElements = cloneElementsWithFreshIds(payload.elements, validAssetIds);
  const bgAssetId =
    payload.includeOwnedImages &&
    payload.canvasSettings.backgroundType === 'image' &&
    payload.canvasSettings.backgroundImageAssetId &&
    validAssetIds.has(String(payload.canvasSettings.backgroundImageAssetId))
      ? payload.canvasSettings.backgroundImageAssetId
      : null;

  const created = await Template.create({
    owner: ownerId,
    name: payload.name,
    slug: toSlug(payload.name),
    description: payload.description || '',
    category: payload.category,
    tags: payload.tags || [],
    layoutType: payload.layoutType || 'Custom',
    colorPalette:
      payload.colorPalette?.length > 0
        ? payload.colorPalette
        : derivePalette(payload.canvasSettings, sanitizedElements),
    typography: payload.typography || {
      headingFont: payload.designSettings?.fontFamily || 'Poppins',
      bodyFont: 'Poppins',
    },
    canvasSettings: {
      ...payload.canvasSettings,
      backgroundType: bgAssetId ? 'image' : 'color',
      backgroundImageAssetId: bgAssetId,
    },
    designSettings: payload.designSettings || {},
    elements: sanitizedElements,
    isSystem: false,
    isActive: true,
  });

  return toTemplateSummary(created.toObject());
}

export async function updatePersonalTemplate({ templateId, ownerId, payload }) {
  const isSystem = SYSTEM_TEMPLATES.some((tpl) => tpl.id === templateId || tpl.slug === templateId);
  if (isSystem) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'System starter templates are read-only.',
      [],
      ERROR_CODES.FORBIDDEN
    );
  }

  if (!isObjectId(templateId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Template not found', [], ERROR_CODES.NOT_FOUND);
  }

  const doc = await Template.findOne({ _id: templateId, owner: ownerId, isActive: true });
  if (!doc) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Template not found', [], ERROR_CODES.NOT_FOUND);
  }

  for (const key of ['name', 'description', 'category', 'tags']) {
    if (payload[key] !== undefined) doc[key] = payload[key];
  }
  await doc.save();

  return toTemplateSummary(doc.toObject());
}

export async function deletePersonalTemplate({ templateId, ownerId }) {
  const isSystem = SYSTEM_TEMPLATES.some((tpl) => tpl.id === templateId || tpl.slug === templateId);
  if (isSystem) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'System starter templates cannot be deleted.',
      [],
      ERROR_CODES.FORBIDDEN
    );
  }

  if (!isObjectId(templateId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Template not found', [], ERROR_CODES.NOT_FOUND);
  }

  const deleted = await Template.findOneAndDelete({ _id: templateId, owner: ownerId });
  if (!deleted) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Template not found', [], ERROR_CODES.NOT_FOUND);
  }

  return { deleted: true, templateId: String(deleted._id) };
}

export async function createBoardFromTemplate({ user, payload }) {
  const tpl = await getTemplateById({ templateId: payload.templateId, ownerId: user._id });

  const requestedAssetIds = [
    ...new Set(
      [
        tpl.canvasSettings?.backgroundImageAssetId
          ? String(tpl.canvasSettings.backgroundImageAssetId)
          : null,
        ...(tpl.elements || [])
          .filter((el) => el.type === 'image' && el.assetId)
          .map((el) => String(el.assetId)),
      ].filter(Boolean)
    ),
  ];

  const validAssetIds = new Set();
  if (requestedAssetIds.length > 0) {
    const owned = await MediaAsset.find({
      _id: { $in: requestedAssetIds },
      owner: user._id,
      deleteStatus: 'active',
    })
      .select('_id')
      .lean();
    for (const a of owned) validAssetIds.add(String(a._id));
  }

  const clonedElements = cloneElementsWithFreshIds(tpl.elements || [], validAssetIds);
  const bgAssetId =
    tpl.canvasSettings?.backgroundType === 'image' &&
    tpl.canvasSettings?.backgroundImageAssetId &&
    validAssetIds.has(String(tpl.canvasSettings.backgroundImageAssetId))
      ? tpl.canvasSettings.backgroundImageAssetId
      : null;

  const board = await VisionBoard.create({
    owner: user._id,
    title: payload.title,
    description: payload.description || '',
    targetYear: payload.targetYear ?? user.preferences?.defaultTargetYear ?? DEFAULT_TARGET_YEAR,
    visibility: payload.visibility || 'private',
    status: 'active',
    templateId: tpl.id || String(tpl._id),
    designSettings: tpl.designSettings || {},
    canvasSettings: {
      width: tpl.canvasSettings?.width || 1600,
      height: tpl.canvasSettings?.height || 1200,
      backgroundColor: tpl.canvasSettings?.backgroundColor || '#F7F5F0',
      backgroundType: bgAssetId ? 'image' : 'color',
      backgroundImageAssetId: bgAssetId,
      backgroundOpacity: tpl.canvasSettings?.backgroundOpacity ?? 1,
      showGrid: true,
      snapToGrid: true,
      gridSize: tpl.canvasSettings?.gridSize || 20,
    },
    elements: clonedElements,
    revision: 1,
    lastEditedAt: new Date(),
  });

  return board;
}
