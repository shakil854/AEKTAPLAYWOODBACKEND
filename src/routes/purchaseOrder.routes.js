import { Router } from 'express';
import {
  listVendors,
  createVendor,
  updateVendor,
  deleteVendor,
  getVendorSummary,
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

router.get('/vendor-summary', getVendorSummary);
router.route('/vendors').get(listVendors).post(createVendor);
router.route('/vendors/:vendorId').patch(updateVendor).delete(deleteVendor);
router.get('/next-number', getNextOrderNumber);
router.route('/').get(listPurchaseOrders).post(createPurchaseOrder);
router.post('/:id/complete', completePurchaseOrder);
router.route('/:id').get(getPurchaseOrderById).delete(deletePurchaseOrder);

export default router;

