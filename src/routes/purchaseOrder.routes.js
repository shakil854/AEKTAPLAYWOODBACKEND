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
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);
router.use(requirePermission('orders'));

router.get('/vendor-summary', getVendorSummary);
router
  .route('/vendors')
  .get(listVendors)
  .post(requirePermission('orders.add'), createVendor);
router
  .route('/vendors/:vendorId')
  .patch(requirePermission('orders.edit'), updateVendor)
  .delete(requirePermission('orders.delete'), deleteVendor);
router.get('/next-number', getNextOrderNumber);
router
  .route('/')
  .get(listPurchaseOrders)
  .post(requirePermission('orders.add'), createPurchaseOrder);
router.post('/:id/complete', requirePermission('orders.edit'), completePurchaseOrder);
router
  .route('/:id')
  .get(getPurchaseOrderById)
  .delete(requirePermission('orders.delete'), deletePurchaseOrder);

export default router;

