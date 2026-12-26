import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  getEditorDocument,
  hydrateEditorResponse,
  saveEditorDocument,
} from '../services/editorService.js';
import {
  getBoardRevisionDetail,
  listBoardRevisions,
  restoreBoardRevision,
} from '../services/revisionService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getEditor = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const document = await getEditorDocument({ boardId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Editor document loaded',
    data: document,
  });
});

export const saveEditor = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const document = await saveEditorDocument({
    boardId,
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: document.unchanged ? 'No changes to save' : 'Vision board saved successfully',
    data: document,
  });
});

export const listRevisions = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const query = req.validated?.query || req.query;
  const result = await listBoardRevisions({ boardId, ownerId: req.user._id, query });
  const { items, currentVersion, ...meta } = result;
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Revision history loaded',
    data: { items, currentVersion },
    meta,
  });
});

export const getRevision = asyncHandler(async (req, res) => {
  const { boardId, revisionId } = req.validated?.params || req.params;
  const result = await getBoardRevisionDetail({ boardId, revisionId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Revision loaded',
    data: result,
  });
});

export const restoreRevision = asyncHandler(async (req, res) => {
  const { boardId, revisionId } = req.validated?.params || req.params;
  const result = await restoreBoardRevision({
    boardId,
    revisionId,
    ownerId: req.user._id,
    expectedVersion: req.body.expectedVersion,
    hydrateBoardFn: hydrateEditorResponse,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: `Restored revision #${result.restoredFromRevisionNumber}`,
    data: result,
  });
});
