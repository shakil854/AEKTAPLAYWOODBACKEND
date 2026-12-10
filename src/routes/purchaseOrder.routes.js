import { Router } from 'express';
import {
  getNextOrderNumber,
  listPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  completePurchaseOrder,
  deletePurchaseOrder,
} from '../controllers/purchaseOrder.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/next-number', getNextOrderNumber);
router.route('/').get(listPurchaseOrders).post(createPurchaseOrder);
router.post('/:id/complete', completePurchaseOrder);
router.route('/:id').get(getPurchaseOrderById).delete(deletePurchaseOrder);

export default router;

