import { HTTP_STATUS } from '../constants/httpStatus.js';
import { TEMPLATE_CATEGORIES } from '../models/Template.js';
import {
  createBoardFromTemplate,
  createPersonalTemplate,
  deletePersonalTemplate,
  getTemplateById,
  listPersonalTemplates,
  listSystemTemplates,
  updatePersonalTemplate,
} from '../services/templateService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listTemplates = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const result = listSystemTemplates({ query });
  const { items, ...meta } = result;
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Templates loaded',
    data: { items, categories: TEMPLATE_CATEGORIES },
    meta,
  });
});

export const listMine = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const result = await listPersonalTemplates({ ownerId: req.user._id, query });
  const { items, ...meta } = result;
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Personal templates loaded',
    data: { items },
    meta,
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const { templateId } = req.validated?.params || req.params;
  const template = await getTemplateById({ templateId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Template loaded',
    data: { template },
  });
});

export const createMine = asyncHandler(async (req, res) => {
  const template = await createPersonalTemplate({
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Personal template saved',
    data: { template },
  });
});

export const updateMine = asyncHandler(async (req, res) => {
  const { templateId } = req.validated?.params || req.params;
  const template = await updatePersonalTemplate({
    templateId,
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Personal template updated',
    data: { template },
  });
});

export const removeMine = asyncHandler(async (req, res) => {
  const { templateId } = req.validated?.params || req.params;
  const result = await deletePersonalTemplate({ templateId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Personal template deleted',
    data: result,
  });
});

export const createFromTemplate = asyncHandler(async (req, res) => {
  const board = await createBoardFromTemplate({ user: req.user, payload: req.body });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Vision board created from template',
    data: { board },
  });
});
