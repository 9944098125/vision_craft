export {
  objectIdSchema,
  safeUrlSchema,
  paginationQuerySchema,
  idParamSchema,
} from './commonSchemas.js';
export {
  BOARD_SORT_OPTIONS,
  elementStylesSchema,
  elementContentSchema,
  boardElementSchema,
  canvasSettingsSchema,
  designSettingsSchema,
  createBoardBodySchema,
  updateBoardBodySchema,
  listBoardsQuerySchema,
} from './boardSchemas.js';
export {
  createThemeBodySchema,
  updateThemeBodySchema,
  bulkCreateThemesBodySchema,
  reorderThemesBodySchema,
  selectedCategorySchema,
  updateDiscoveryBodySchema,
} from './themeSchemas.js';
export {
  MEDIA_SORT_OPTIONS,
  listMediaQuerySchema,
  updateMediaBodySchema,
  deleteMediaQuerySchema,
  bulkDeleteMediaBodySchema,
  attachThemeAssetsBodySchema,
} from './mediaSchemas.js';
export {
  saveEditorDocumentBodySchema,
  listRevisionsQuerySchema,
  revisionParamsSchema,
  restoreRevisionBodySchema,
} from './editorSchemas.js';
export {
  TEMPLATE_SORT_OPTIONS,
  listTemplatesQuerySchema,
  templateIdParamSchema,
  createPersonalTemplateBodySchema,
  updatePersonalTemplateBodySchema,
  createBoardFromTemplateBodySchema,
} from './templateSchemas.js';
export {
  refineGoalBodySchema,
  suggestThemesBodySchema,
  suggestScenesBodySchema,
  generateCaptionsBodySchema,
  generateAffirmationsBodySchema,
  generateImagePromptBodySchema,
  goalRefinementOutputSchema,
  themeSuggestionsOutputSchema,
  sceneSuggestionsOutputSchema,
  captionGenerationOutputSchema,
  affirmationGenerationOutputSchema,
  imagePromptOutputSchema,
} from './aiSchemas.js';
