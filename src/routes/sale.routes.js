import { Router } from 'express';
import {
  getNextInvoiceNumber,
  listSales,
  getSaleById,
  createSale,
  deleteSale,
} from '../controllers/sale.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/next-invoice', getNextInvoiceNumber);
router.route('/').get(listSales).post(createSale);
router.route('/:id').get(getSaleById).delete(authorize('admin'), deleteSale);

export default router;

