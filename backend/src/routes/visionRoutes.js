import { Router } from 'express';
import { listCategories } from '../controllers/themeController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/categories', listCategories);

export default router;
