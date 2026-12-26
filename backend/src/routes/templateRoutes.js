import { Router } from 'express';
import {
  createMine,
  getOne,
  listMine,
  listTemplates,
  removeMine,
  updateMine,
} from '../controllers/templateController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createPersonalTemplateBodySchema,
  listTemplatesQuerySchema,
  templateIdParamSchema,
  updatePersonalTemplateBodySchema,
} from '../validators/index.js';

const router = Router();

router.use(requireAuth);

// Static route /mine MUST be registered before /:templateId
router.get('/mine', validate({ query: listTemplatesQuerySchema }), listMine);
router.post('/', validate({ body: createPersonalTemplateBodySchema }), createMine);

router.get('/', validate({ query: listTemplatesQuerySchema }), listTemplates);
router.get('/:templateId', validate({ params: templateIdParamSchema }), getOne);
router.patch(
  '/:templateId',
  validate({ params: templateIdParamSchema, body: updatePersonalTemplateBodySchema }),
  updateMine
);
router.delete('/:templateId', validate({ params: templateIdParamSchema }), removeMine);

export default router;
