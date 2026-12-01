import { Router } from 'express';
import {
  listAccounts,
  getAccountById,
  createAccount,
  addTransaction,
  deleteTransaction,
  deleteAccount,
} from '../controllers/account.controller.js';

const router = Router();

router.route('/').get(listAccounts).post(createAccount);
router.route('/:id').get(getAccountById).delete(deleteAccount);
router.route('/:id/transactions').post(addTransaction);
router.route('/:id/transactions/:txId').delete(deleteTransaction);

export default router;

