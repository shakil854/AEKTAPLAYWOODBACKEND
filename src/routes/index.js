import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import accountRoutes from './account.routes.js';
import plyRoutes from './ply.routes.js';
import stockRoutes from './stock.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/ply', plyRoutes);
router.use('/stock', stockRoutes);

export default router;

