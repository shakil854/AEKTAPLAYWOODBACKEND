import { Op } from 'sequelize';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { sequelize, Account, AccountTransaction } = db;

function computeTotals(transactions = []) {
  let totalUdhar = 0;
  let totalJama = 0;

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'UDHAR') {
      totalUdhar += amt;
    } else if (tx.type === 'JAMA') {
      totalJama += amt;
    }
  }

  const balance = Number((totalUdhar - totalJama).toFixed(2));
  return {
    totalUdhar: Number(totalUdhar.toFixed(2)),
    totalJama: Number(totalJama.toFixed(2)),
    balance,
  };
}

function formatAccountWithSummary(account) {
  const plain = account.get({ plain: true });
  const transactions = plain.transactions || [];
  const totals = computeTotals(transactions);
  const lastTx = transactions[0] || null;

  return {
    id: plain.id,
    name: plain.name,
    phone: plain.phone || '',
    address: plain.address || '',
    notes: plain.notes || '',
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
    ...totals,
    transactionCount: transactions.length,
    lastTransactionDate: lastTx?.transactionDate || null,
  };
}

export const listAccounts = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').trim();
  const where = search
    ? {
        [Op.or]: [
          { name: { [Op.like]: `%${search}%` } },
          { phone: { [Op.like]: `%${search}%` } },
          { address: { [Op.like]: `%${search}%` } },
        ],
      }
    : undefined;

  const accounts = await Account.findAll({
    where,
    include: [
      {
        model: AccountTransaction,
        as: 'transactions',
        attributes: ['id', 'type', 'amount', 'transactionDate'],
        separate: true,
        order: [
          ['transactionDate', 'DESC'],
          ['id', 'DESC'],
        ],
      },
    ],
    order: [['updatedAt', 'DESC']],
  });

  const formatted = accounts.map(formatAccountWithSummary);
  const summary = formatted.reduce(
    (acc, item) => {
      acc.totalAccounts += 1;
      acc.totalUdhar += item.totalUdhar;
      acc.totalJama += item.totalJama;
      acc.netReceivable += item.balance;
      return acc;
    },
    { totalAccounts: 0, totalUdhar: 0, totalJama: 0, netReceivable: 0 }
  );

  summary.totalUdhar = Number(summary.totalUdhar.toFixed(2));
  summary.totalJama = Number(summary.totalJama.toFixed(2));
  summary.netReceivable = Number(summary.netReceivable.toFixed(2));

  res.status(200).json(new ApiResponse(200, { summary, accounts: formatted }, 'Accounts fetched'));
});

export const getAccountById = asyncHandler(async (req, res) => {
  const account = await Account.findByPk(req.params.id, {
    include: [
      {
        model: AccountTransaction,
        as: 'transactions',
        separate: true,
        order: [
          ['transactionDate', 'DESC'],
          ['id', 'DESC'],
        ],
      },
    ],
  });

  if (!account) {
    throw new ApiError(404, 'Account not found');
  }

  const plain = account.get({ plain: true });
  const totals = computeTotals(plain.transactions);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        ...plain,
        ...totals,
      },
      'Account details fetched'
    )
  );
});

export const createAccount = asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim();
  const phone = (req.body.phone || '').trim() || null;
  const address = (req.body.address || '').trim() || null;
  const notes = (req.body.notes || '').trim() || null;
  const openingUdhar = Number(req.body.openingUdhar || 0);
  const openingNote = (req.body.openingNote || '').trim() || 'Opening Udhar';

  if (!name) {
    throw new ApiError(400, 'Customer / party name is required');
  }

  if (Number.isNaN(openingUdhar) || openingUdhar < 0) {
    throw new ApiError(400, 'Opening udhar must be 0 or greater');
  }

  const created = await sequelize.transaction(async (t) => {
    const account = await Account.create(
      { name, phone, address, notes },
      { transaction: t }
    );

    if (openingUdhar > 0) {
      await AccountTransaction.create(
        {
          accountId: account.id,
          type: 'UDHAR',
          amount: openingUdhar,
          note: openingNote,
          transactionDate: req.body.transactionDate || new Date().toISOString().slice(0, 10),
        },
        { transaction: t }
      );
    }

    return account;
  });

  const fullAccount = await Account.findByPk(created.id, {
    include: [{ model: AccountTransaction, as: 'transactions' }],
  });

  res
    .status(201)
    .json(new ApiResponse(201, formatAccountWithSummary(fullAccount), 'Account created'));
});

export const addTransaction = asyncHandler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) {
    throw new ApiError(404, 'Account not found');
  }

  const type = String(req.body.type || '').toUpperCase();
  const amount = Number(req.body.amount);
  const note = (req.body.note || '').trim() || null;
  const transactionDate = req.body.transactionDate || new Date().toISOString().slice(0, 10);

  if (!['UDHAR', 'JAMA'].includes(type)) {
    throw new ApiError(400, 'Transaction type must be UDHAR or JAMA');
  }

  if (Number.isNaN(amount) || amount <= 0) {
    throw new ApiError(400, 'Amount must be greater than 0');
  }

  const tx = await AccountTransaction.create({
    accountId: account.id,
    type,
    amount,
    note,
    transactionDate,
  });

  res
    .status(201)
    .json(
      new ApiResponse(
        201,
        tx,
        type === 'UDHAR' ? 'Udhar entry added' : 'Jama entry recorded'
      )
    );
});

export const deleteTransaction = asyncHandler(async (req, res) => {
  const tx = await AccountTransaction.findOne({
    where: { id: req.params.txId, accountId: req.params.id },
  });

  if (!tx) {
    throw new ApiError(404, 'Transaction not found');
  }

  await tx.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Transaction deleted'));
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) {
    throw new ApiError(404, 'Account not found');
  }

  await account.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Account deleted'));
});

