import { Router } from 'express';
import {
  getNextInvoiceNumber,
  listSales,
  getSaleById,
  createSale,
  updateSale,
  deleteSale,
} from '../controllers/sale.controller.js';
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);
router.use(requirePermission('sell'));

router.get('/next-invoice', getNextInvoiceNumber);
router.route('/').get(listSales).post(requirePermission('sell.add'), createSale);
router
  .route('/:id')
  .get(getSaleById)
  .put(requirePermission('sell.edit'), updateSale)
  .delete(requirePermission('sell.delete'), deleteSale);

export default router;

