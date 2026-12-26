import { Router } from 'express';
import {
  archive,
  create,
  duplicate,
  getOne,
  getStats,
  list,
  remove,
  restore,
  update,
} from '../controllers/boardController.js';
import {
  getEditor,
  getRevision,
  listRevisions,
  restoreRevision,
  saveEditor,
} from '../controllers/editorController.js';
import { createFromTemplate } from '../controllers/templateController.js';
import { attachThemeAssets, detachThemeAsset } from '../controllers/mediaController.js';
import {
  bulkCreateThemes,
  createTheme,
  getTheme,
  listThemes,
  removeTheme,
  reorderThemes,
  saveDiscovery,
  updateTheme,
} from '../controllers/themeController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  attachThemeAssetsBodySchema,
  bulkCreateThemesBodySchema,
  createBoardBodySchema,
  createBoardFromTemplateBodySchema,
  createThemeBodySchema,
  idParamSchema,
  listBoardsQuerySchema,
  listRevisionsQuerySchema,
  objectIdSchema,
  reorderThemesBodySchema,
  restoreRevisionBodySchema,
  revisionParamsSchema,
  saveEditorDocumentBodySchema,
  updateBoardBodySchema,
  updateDiscoveryBodySchema,
  updateThemeBodySchema,
} from '../validators/index.js';
import { z } from 'zod';

const router = Router();
const boardIdParams = idParamSchema('boardId');
const boardThemeParams = z.object({
  boardId: objectIdSchema,
  themeId: objectIdSchema,
});
const boardThemeAssetParams = z.object({
  boardId: objectIdSchema,
  themeId: objectIdSchema,
  assetId: objectIdSchema,
});

router.use(requireAuth);

// Static routes before parameterized /:boardId routes
router.get('/stats', getStats);
router.post(
  '/from-template',
  validate({ body: createBoardFromTemplateBodySchema }),
  createFromTemplate
);

router.get('/', validate({ query: listBoardsQuerySchema }), list);
router.post('/', validate({ body: createBoardBodySchema }), create);

router.get('/:boardId', validate({ params: boardIdParams }), getOne);
router.patch('/:boardId', validate({ params: boardIdParams, body: updateBoardBodySchema }), update);
router.post('/:boardId/duplicate', validate({ params: boardIdParams }), duplicate);
router.patch('/:boardId/archive', validate({ params: boardIdParams }), archive);
router.patch('/:boardId/restore', validate({ params: boardIdParams }), restore);
router.delete('/:boardId', validate({ params: boardIdParams }), remove);

// Interactive editor document & revision history (Prompts 08 & 10)
router.get('/:boardId/editor', validate({ params: boardIdParams }), getEditor);
router.put(
  '/:boardId/editor',
  validate({ params: boardIdParams, body: saveEditorDocumentBodySchema }),
  saveEditor
);
router.get(
  '/:boardId/revisions',
  validate({ params: boardIdParams, query: listRevisionsQuerySchema }),
  listRevisions
);
router.get(
  '/:boardId/revisions/:revisionId',
  validate({ params: revisionParamsSchema }),
  getRevision
);
router.post(
  '/:boardId/revisions/:revisionId/restore',
  validate({ params: revisionParamsSchema, body: restoreRevisionBodySchema }),
  restoreRevision
);

// Discovery progress
router.patch(
  '/:boardId/discovery',
  validate({ params: boardIdParams, body: updateDiscoveryBodySchema }),
  saveDiscovery
);

// Board themes & goals (static subpaths before /:themeId)
router.get('/:boardId/themes', validate({ params: boardIdParams }), listThemes);
router.post(
  '/:boardId/themes',
  validate({ params: boardIdParams, body: createThemeBodySchema }),
  createTheme
);
router.post(
  '/:boardId/themes/bulk',
  validate({ params: boardIdParams, body: bulkCreateThemesBodySchema }),
  bulkCreateThemes
);
router.patch(
  '/:boardId/themes/reorder',
  validate({ params: boardIdParams, body: reorderThemesBodySchema }),
  reorderThemes
);
router.get('/:boardId/themes/:themeId', validate({ params: boardThemeParams }), getTheme);
router.patch(
  '/:boardId/themes/:themeId',
  validate({ params: boardThemeParams, body: updateThemeBodySchema }),
  updateTheme
);
router.delete('/:boardId/themes/:themeId', validate({ params: boardThemeParams }), removeTheme);

// Reusable MediaAsset references attached to a theme/goal
router.post(
  '/:boardId/themes/:themeId/assets',
  validate({ params: boardThemeParams, body: attachThemeAssetsBodySchema }),
  attachThemeAssets
);
router.delete(
  '/:boardId/themes/:themeId/assets/:assetId',
  validate({ params: boardThemeAssetParams }),
  detachThemeAsset
);

export default router;
