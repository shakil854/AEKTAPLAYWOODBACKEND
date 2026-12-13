import { Op } from 'sequelize';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { sequelize, Account, AccountTransaction, Sale, SaleItem } = db;

function computeTotals(transactions = []) {
  let totalUdhar = 0;
  let totalJama = 0;
  let totalCash = 0;

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'UDHAR') {
      totalUdhar += amt;
    } else if (tx.type === 'JAMA') {
      totalJama += amt;
    } else if (tx.type === 'CASH') {
      totalCash += amt;
    }
  }

  const balance = Number((totalUdhar - totalJama).toFixed(2));
  return {
    totalUdhar: Number(totalUdhar.toFixed(2)),
    totalJama: Number(totalJama.toFixed(2)),
    totalCash: Number(totalCash.toFixed(2)),
    balance,
  };
}

function parseDueDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, 'Invalid due date / time');
  }
  return parsed;
}

function computeOverdueStatus(dueDateValue, balance) {
  if (!dueDateValue) {
    return { dueDate: null, isOverdue: false, daysOverdue: 0, overdueMinutes: 0, overdueLabel: '' };
  }

  const parsed = new Date(dueDateValue);
  if (Number.isNaN(parsed.getTime())) {
    return { dueDate: null, isOverdue: false, daysOverdue: 0, overdueMinutes: 0, overdueLabel: '' };
  }

  const dueDate = parsed.toISOString();
  if (balance <= 0) {
    return { dueDate, isOverdue: false, daysOverdue: 0, overdueMinutes: 0, overdueLabel: '' };
  }

  const diffMs = Date.now() - parsed.getTime();
  if (diffMs < 0) {
    return { dueDate, isOverdue: false, daysOverdue: 0, overdueMinutes: 0, overdueLabel: '' };
  }

  const overdueMinutes = Math.max(1, Math.floor(diffMs / 60000));
  const daysOverdue = Math.floor(diffMs / 86400000);
  const hours = Math.floor(overdueMinutes / 60);
  const mins = overdueMinutes % 60;

  let overdueLabel = `${mins}m`;
  if (daysOverdue >= 1) {
    const remHours = hours % 24;
    overdueLabel = remHours > 0 ? `${daysOverdue}d ${remHours}h` : `${daysOverdue}d`;
  } else if (hours >= 1) {
    overdueLabel = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }

  return {
    dueDate,
    isOverdue: true,
    daysOverdue,
    overdueMinutes,
    overdueLabel,
  };
}

function formatAccountWithSummary(account) {
  const plain = account.get({ plain: true });
  const transactions = plain.transactions || [];
  const totals = computeTotals(transactions);
  const lastTx = transactions[0] || null;
  const overdue = computeOverdueStatus(plain.dueDate, totals.balance);

  return {
    id: plain.id,
    name: plain.name,
    phone: plain.phone || '',
    address: plain.address || '',
    notes: plain.notes || '',
    ...overdue,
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

  const formatted = accounts.map(formatAccountWithSummary).sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) {
      return a.isOverdue ? -1 : 1;
    }
    if (a.isOverdue && b.isOverdue) {
      return b.overdueMinutes - a.overdueMinutes;
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const summary = formatted.reduce(
    (acc, item) => {
      acc.totalAccounts += 1;
      acc.totalUdhar += item.totalUdhar;
      acc.totalJama += item.totalJama;
      acc.totalCash += item.totalCash;
      acc.netReceivable += item.balance;
      if (item.isOverdue) acc.overdueCount += 1;
      return acc;
    },
    { totalAccounts: 0, totalUdhar: 0, totalJama: 0, totalCash: 0, netReceivable: 0, overdueCount: 0 }
  );

  summary.totalUdhar = Number(summary.totalUdhar.toFixed(2));
  summary.totalJama = Number(summary.totalJama.toFixed(2));
  summary.totalCash = Number(summary.totalCash.toFixed(2));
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
  const overdue = computeOverdueStatus(plain.dueDate, totals.balance);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        ...plain,
        ...overdue,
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
  const dueDate = parseDueDate(req.body.dueDate);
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
      { name, phone, address, notes, dueDate },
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

  if (!['UDHAR', 'JAMA', 'CASH'].includes(type)) {
    throw new ApiError(400, 'Transaction type must be UDHAR, JAMA, or CASH');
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

  if (type === 'UDHAR' && req.body.dueDate !== undefined) {
    account.dueDate = parseDueDate(req.body.dueDate);
    account.dueNotifiedAt = null;
    await account.save();
  }

  const message =
    type === 'UDHAR'
      ? 'Udhar entry added'
      : type === 'JAMA'
        ? 'Jama entry recorded'
        : 'Cash entry recorded';

  res.status(201).json(new ApiResponse(201, tx, message));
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

export const updateAccount = asyncHandler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) {
    throw new ApiError(404, 'Account not found');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (!name) throw new ApiError(400, 'Customer / party name is required');
    account.name = name;
  }
  if (req.body.phone !== undefined) account.phone = (req.body.phone || '').trim() || null;
  if (req.body.address !== undefined) account.address = (req.body.address || '').trim() || null;
  if (req.body.notes !== undefined) account.notes = (req.body.notes || '').trim() || null;
  if (req.body.dueDate !== undefined) {
    account.dueDate = parseDueDate(req.body.dueDate);
    account.dueNotifiedAt = null;
  }

  await account.save();

  const fullAccount = await Account.findByPk(account.id, {
    include: [{ model: AccountTransaction, as: 'transactions' }],
  });

  res
    .status(200)
    .json(new ApiResponse(200, formatAccountWithSummary(fullAccount), 'Account updated'));
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) {
    throw new ApiError(404, 'Account not found');
  }

  await account.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Account deleted'));
});

export const getAccountCombinedBill = asyncHandler(async (req, res) => {
  const account = await Account.findByPk(req.params.id, {
    attributes: ['id', 'name', 'phone', 'address'],
  });
  if (!account) {
    throw new ApiError(404, 'Account not found');
  }

  const startDate = String(req.query.startDate || '').trim();
  const endDate = String(req.query.endDate || '').trim();
  const paymentType = String(req.query.paymentType || '').trim().toUpperCase();

  const where = { accountId: account.id };
  if (startDate && endDate) {
    where.saleDate = { [Op.between]: [startDate, endDate] };
  } else if (startDate) {
    where.saleDate = { [Op.gte]: startDate };
  } else if (endDate) {
    where.saleDate = { [Op.lte]: endDate };
  }

  if (paymentType === 'CASH' || paymentType === 'UDHAR' || paymentType === 'JAMA') {
    where.paymentType = paymentType;
  }

  const sales = await Sale.findAll({
    where,
    include: [{ model: SaleItem, as: 'items' }],
    order: [
      ['saleDate', 'ASC'],
      ['invoiceNumber', 'ASC'],
      ['id', 'ASC'],
      [{ model: SaleItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: SaleItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  const items = [];
  const summary = {
    totalBills: 0,
    totalItems: 0,
    totalAmount: 0,
    cashAmount: 0,
    udharAmount: 0,
    jamaAmount: 0,
  };

  for (const sale of sales) {
    const plainSale = sale.get({ plain: true });
    const saleAmt = Number(plainSale.totalAmount) || 0;
    summary.totalBills += 1;
    summary.totalAmount += saleAmt;

    if (plainSale.paymentType === 'UDHAR') {
      summary.udharAmount += saleAmt;
    } else if (plainSale.paymentType === 'JAMA') {
      summary.jamaAmount += saleAmt;
    } else {
      summary.cashAmount += saleAmt;
    }

    for (const item of plainSale.items || []) {
      summary.totalItems += 1;
      items.push({
        ...item,
        saleId: plainSale.id,
        invoiceNumber: plainSale.invoiceNumber,
        saleDate: plainSale.saleDate,
        paymentType: plainSale.paymentType,
      });
    }
  }

  summary.totalAmount = Number(summary.totalAmount.toFixed(2));
  summary.cashAmount = Number(summary.cashAmount.toFixed(2));
  summary.udharAmount = Number(summary.udharAmount.toFixed(2));
  summary.jamaAmount = Number(summary.jamaAmount.toFixed(2));

  res.status(200).json(
    new ApiResponse(
      200,
      {
        account: account.get({ plain: true }),
        summary,
        sales,
        items,
      },
      'Combined bill fetched'
    )
  );
});

