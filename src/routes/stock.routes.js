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
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/overview', getStockOverview);
router.patch('/quantity', upsertStockQuantity);
router.route('/categories').get(listCategories).post(createCategory);
router.delete('/categories/:categoryId', authorize('admin'), deleteCategory);
router.get('/categories/:categoryId/items', getCategoryItems);

router.post('/categories/:categoryId/variants', createVariant);
router
  .route('/categories/:categoryId/variants/:variantId')
  .patch(updateVariant)
  .delete(authorize('admin'), deleteVariant);

router.post('/categories/:categoryId/sizes', createSize);
router.delete('/categories/:categoryId/sizes/:sizeId', authorize('admin'), deleteSize);

export default router;

