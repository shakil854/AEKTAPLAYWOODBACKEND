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
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router
  .route('/')
  .get(requirePermission('accounts', 'sell'), listAccounts)
  .post(requirePermission('accounts.add'), createAccount);
router
  .route('/:id')
  .get(requirePermission('accounts'), getAccountById)
  .patch(requirePermission('accounts.edit'), updateAccount)
  .delete(requirePermission('accounts.delete'), deleteAccount);
router.route('/:id/transactions').post(requirePermission('accounts.add'), addTransaction);
router
  .route('/:id/transactions/:txId')
  .delete(requirePermission('accounts.delete'), deleteTransaction);
router.get('/:id/combined-bill', requirePermission('accounts'), getAccountCombinedBill);

export default router;

