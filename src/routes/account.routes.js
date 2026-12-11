import { Router } from 'express';
import {
  listAccounts,
  getAccountById,
  createAccount,
  updateAccount,
  addTransaction,
  deleteTransaction,
  deleteAccount,
  getAccountCombinedBill,
} from '../controllers/account.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.route('/').get(listAccounts).post(createAccount);
router
  .route('/:id')
  .get(getAccountById)
  .patch(updateAccount)
  .delete(authorize('admin'), deleteAccount);
router.route('/:id/transactions').post(addTransaction);
router.route('/:id/transactions/:txId').delete(authorize('admin'), deleteTransaction);
router.get('/:id/combined-bill', getAccountCombinedBill);

export default router;

