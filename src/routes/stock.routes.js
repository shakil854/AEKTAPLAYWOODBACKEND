import { Router } from 'express';
import {
  listCategories,
  getStockOverview,
  createCategory,
  deleteCategory,
  getCategoryItems,
  createVariant,
  updateVariant,
  deleteVariant,
  createSize,
  deleteSize,
  upsertStockQuantity,
} from '../controllers/stock.controller.js';
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/overview', requirePermission('stock', 'sell', 'orders'), getStockOverview);
router.patch('/quantity', requirePermission('stock.edit'), upsertStockQuantity);
router
  .route('/categories')
  .get(requirePermission('stock', 'sell', 'orders'), listCategories)
  .post(requirePermission('stock.add'), createCategory);
router.delete('/categories/:categoryId', requirePermission('stock.delete'), deleteCategory);
router.get(
  '/categories/:categoryId/items',
  requirePermission('stock', 'sell', 'orders'),
  getCategoryItems
);

router.post('/categories/:categoryId/variants', requirePermission('stock.add'), createVariant);
router
  .route('/categories/:categoryId/variants/:variantId')
  .patch(requirePermission('stock.edit'), updateVariant)
  .delete(requirePermission('stock.delete'), deleteVariant);

router.post('/categories/:categoryId/sizes', requirePermission('stock.add'), createSize);
router.delete('/categories/:categoryId/sizes/:sizeId', requirePermission('stock.delete'), deleteSize);

export default router;

