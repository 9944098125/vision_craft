import { Router } from 'express';
import { checkHealth, checkReadiness } from '../controllers/healthController.js';

const router = Router();

router.get('/', checkHealth);
router.get('/ready', checkReadiness);

export default router;
