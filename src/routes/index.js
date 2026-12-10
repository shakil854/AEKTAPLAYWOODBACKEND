import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import accountRoutes from './account.routes.js';
import plyRoutes from './ply.routes.js';
import stockRoutes from './stock.routes.js';
import saleRoutes from './sale.routes.js';
import purchaseOrderRoutes from './purchaseOrder.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/ply', plyRoutes);
router.use('/stock', stockRoutes);
router.use('/sales', saleRoutes);
router.use('/purchase-orders', purchaseOrderRoutes);

export default router;

