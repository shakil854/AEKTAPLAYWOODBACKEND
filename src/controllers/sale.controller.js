import { Op } from 'sequelize';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { adjustStockForItems } from '../utils/stockHelper.js';

const { sequelize, Sale, SaleItem, Account, AccountTransaction } = db;

function toPositiveOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (Number.isNaN(num) || num <= 0) return null;
  return num;
}

function computeSaleItem(raw, index) {
  const itemName = String(raw.itemName || '').trim();
  if (!itemName) {
    throw new ApiError(400, `Item #${index + 1}: Item name is required`);
  }

  const quantity = Number(raw.quantity);
  if (Number.isNaN(quantity) || quantity <= 0) {
    throw new ApiError(400, `Item #${index + 1}: Quantity must be greater than 0`);
  }

  const rate = Number(raw.rate);
  if (Number.isNaN(rate) || rate < 0) {
    throw new ApiError(400, `Item #${index + 1}: Rate must be 0 or greater`);
  }

  const rateUnit = String(raw.rateUnit || 'pis').trim() || 'pis';
  const sizeUnit = raw.sizeUnit === 'in' || raw.sizeUnit === 'ft' ? raw.sizeUnit : null;
  const lengthVal = toPositiveOrNull(raw.lengthVal);
  const widthVal = toPositiveOrNull(raw.widthVal);
  const feetPerPiece = toPositiveOrNull(raw.feetPerPiece);

  let sqFt = toPositiveOrNull(raw.sqFt);
  let amount = 0;

  if (rateUnit === 'sf') {
    if (lengthVal && widthVal) {
      sqFt =
        sizeUnit === 'in'
          ? Number(((lengthVal * widthVal) / 144).toFixed(2))
          : Number((lengthVal * widthVal).toFixed(2));
    }
    if (sqFt && sqFt > 0) {
      amount = Number((sqFt * rate * quantity).toFixed(2));
    } else {
      amount = Number((rate * quantity).toFixed(2));
    }
  } else if (rateUnit === 'ft') {
    const feet = feetPerPiece || lengthVal;
    if (feet && feet > 0) {
      amount = Number((feet * rate * quantity).toFixed(2));
    } else {
      amount = Number((rate * quantity).toFixed(2));
    }
  } else {
    amount = Number((rate * quantity).toFixed(2));
  }

  let sizeLabel = String(raw.sizeLabel || '').trim();
  if (!sizeLabel && lengthVal && widthVal) {
    sizeLabel = `${lengthVal} × ${widthVal}${sizeUnit ? ` ${sizeUnit}` : ''}`;
  } else if (!sizeLabel && feetPerPiece) {
    sizeLabel = `${feetPerPiece} ft`;
  }

  return {
    categoryId: raw.categoryId ? Number(raw.categoryId) : null,
    variantId: raw.variantId ? Number(raw.variantId) : null,
    sizeId: raw.sizeId ? Number(raw.sizeId) : null,
    itemName,
    sizeLabel: sizeLabel || null,
    sizeUnit,
    lengthVal,
    widthVal,
    sqFt,
    feetPerPiece,
    rateUnit,
    quantity: Number(quantity.toFixed(2)),
    rate: Number(rate.toFixed(2)),
    amount,
    sortOrder: index,
  };
}

export const getNextInvoiceNumber = asyncHandler(async (_req, res) => {
  const maxInvoice = await Sale.max('invoiceNumber', { paranoid: false });
  const nextInvoiceNumber = maxInvoice ? Number(maxInvoice) + 1 : 1;
  res.status(200).json(new ApiResponse(200, { nextInvoiceNumber }, 'Next invoice number fetched'));
});

export const listSales = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim();
  const startDate = String(req.query.startDate || '').trim();
  const endDate = String(req.query.endDate || '').trim();
  const paymentType = String(req.query.paymentType || '').trim().toUpperCase();

  const where = {};

  if (search) {
    where[Op.or] = [
      { customerName: { [Op.like]: `%${search}%` } },
      { customerPhone: { [Op.like]: `%${search}%` } },
      ...(Number.isInteger(Number(search)) ? [{ invoiceNumber: Number(search) }] : []),
    ];
  }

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
    include: [
      { model: SaleItem, as: 'items' },
      { model: Account, as: 'account', attributes: ['id', 'name', 'phone'] },
    ],
    order: [
      ['invoiceNumber', 'DESC'],
      ['id', 'DESC'],
      [{ model: SaleItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: SaleItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  const summary = sales.reduce(
    (acc, sale) => {
      const amt = Number(sale.totalAmount) || 0;
      acc.totalBills += 1;
      acc.totalAmount += amt;
      if (sale.paymentType === 'UDHAR') {
        acc.udharCount += 1;
        acc.udharAmount += amt;
      } else if (sale.paymentType === 'JAMA') {
        acc.jamaCount += 1;
        acc.jamaAmount += amt;
      } else {
        acc.cashCount += 1;
        acc.cashAmount += amt;
      }
      return acc;
    },
    {
      totalBills: 0,
      totalAmount: 0,
      cashCount: 0,
      cashAmount: 0,
      udharCount: 0,
      udharAmount: 0,
      jamaCount: 0,
      jamaAmount: 0,
    }
  );

  summary.totalAmount = Number(summary.totalAmount.toFixed(2));
  summary.cashAmount = Number(summary.cashAmount.toFixed(2));
  summary.udharAmount = Number(summary.udharAmount.toFixed(2));
  summary.jamaAmount = Number(summary.jamaAmount.toFixed(2));

  res.status(200).json(new ApiResponse(200, { summary, sales }, 'Sales fetched'));
});

export const getSaleById = asyncHandler(async (req, res) => {
  const sale = await Sale.findByPk(req.params.id, {
    include: [
      { model: SaleItem, as: 'items' },
      { model: Account, as: 'account', attributes: ['id', 'name', 'phone'] },
    ],
    order: [
      [{ model: SaleItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: SaleItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  if (!sale) {
    throw new ApiError(404, 'Bill not found');
  }

  res.status(200).json(new ApiResponse(200, sale, 'Bill fetched'));
});

export const createSale = asyncHandler(async (req, res) => {
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    throw new ApiError(400, 'Please add at least one item to the bill');
  }

  const parsedItems = rawItems.map((item, idx) => computeSaleItem(item, idx));
  const totalAmount = Number(
    parsedItems.reduce((sum, item) => sum + Number(item.amount || 0), 0).toFixed(2)
  );

  const paymentType = ['CASH', 'UDHAR', 'JAMA'].includes(req.body.paymentType)
    ? req.body.paymentType
    : 'CASH';
  const accountId = req.body.accountId ? Number(req.body.accountId) : null;
  const createAccount = Boolean(req.body.createAccount) && !accountId;

  if ((paymentType === 'UDHAR' || paymentType === 'JAMA') && !accountId && !createAccount) {
    throw new ApiError(400, 'Please select an Account or check Create new Account for Udhar entry');
  }

  const saleDate = req.body.saleDate || new Date().toISOString().slice(0, 10);
  const notes = String(req.body.notes || '').trim() || null;

  const createdSale = await sequelize.transaction(async (transaction) => {
    let linkedAccount = null;
    if (accountId) {
      linkedAccount = await Account.findByPk(accountId, { transaction });
      if (!linkedAccount) {
        throw new ApiError(404, 'Selected account not found');
      }
    }

    const customerName =
      String(req.body.customerName || '').trim() || linkedAccount?.name || '';
    if (!customerName) {
      throw new ApiError(400, 'Customer name is required');
    }

    const customerPhone =
      String(req.body.customerPhone || '').trim() || linkedAccount?.phone || null;
    const customerAddress =
      String(req.body.customerAddress || '').trim() || linkedAccount?.address || null;

    if (!linkedAccount && createAccount) {
      linkedAccount = await Account.create(
        {
          name: customerName,
          phone: customerPhone,
          address: customerAddress,
        },
        { transaction }
      );
    }

    let invoiceNumber = req.body.invoiceNumber ? Number(req.body.invoiceNumber) : null;
    if (invoiceNumber !== null) {
      if (!Number.isInteger(invoiceNumber) || invoiceNumber <= 0) {
        throw new ApiError(400, 'Invoice number must be a positive whole number');
      }
      const existing = await Sale.findOne({
        where: { invoiceNumber },
        paranoid: false,
        transaction,
      });
      if (existing) {
        throw new ApiError(409, `Invoice No. ${String(invoiceNumber).padStart(4, '0')} already exists`);
      }
    } else {
      const maxInvoice = await Sale.max('invoiceNumber', { paranoid: false, transaction });
      invoiceNumber = maxInvoice ? Number(maxInvoice) + 1 : 1;
    }

    let accountTransactionId = null;
    if (linkedAccount && (paymentType === 'UDHAR' || paymentType === 'JAMA') && totalAmount > 0) {
      const tx = await AccountTransaction.create(
        {
          accountId: linkedAccount.id,
          type: paymentType,
          amount: totalAmount,
          note: `Bill #${String(invoiceNumber).padStart(4, '0')}${notes ? ` - ${notes}` : ''}`,
          transactionDate: saleDate,
        },
        { transaction }
      );
      accountTransactionId = tx.id;
      linkedAccount.changed('updatedAt', true);
      await linkedAccount.save({ transaction });
    }

    const sale = await Sale.create(
      {
        invoiceNumber,
        saleDate,
        customerName,
        customerPhone,
        customerAddress,
        accountId: linkedAccount ? linkedAccount.id : null,
        paymentType,
        accountTransactionId,
        totalAmount,
        notes,
        createdBy: req.user?.id || null,
      },
      { transaction }
    );

    await SaleItem.bulkCreate(
      parsedItems.map((item) => ({ ...item, saleId: sale.id })),
      { transaction }
    );

    await adjustStockForItems(parsedItems, -1, transaction);

    return sale;
  });

  const fullSale = await Sale.findByPk(createdSale.id, {
    include: [
      { model: SaleItem, as: 'items' },
      { model: Account, as: 'account', attributes: ['id', 'name', 'phone'] },
    ],
    order: [
      [{ model: SaleItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: SaleItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  res.status(201).json(new ApiResponse(201, fullSale, 'Bill saved successfully'));
});

export const updateSale = asyncHandler(async (req, res) => {
  const sale = await Sale.findByPk(req.params.id, {
    include: [{ model: SaleItem, as: 'items' }],
  });
  if (!sale) {
    throw new ApiError(404, 'Bill not found');
  }

  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    throw new ApiError(400, 'Please add at least one item to the bill');
  }

  const parsedItems = rawItems.map((item, idx) => computeSaleItem(item, idx));
  const totalAmount = Number(
    parsedItems.reduce((sum, item) => sum + Number(item.amount || 0), 0).toFixed(2)
  );

  const paymentType = ['CASH', 'UDHAR', 'JAMA'].includes(req.body.paymentType)
    ? req.body.paymentType
    : 'CASH';
  const accountId = req.body.accountId ? Number(req.body.accountId) : null;
  const createAccount = Boolean(req.body.createAccount) && !accountId;

  if ((paymentType === 'UDHAR' || paymentType === 'JAMA') && !accountId && !createAccount) {
    throw new ApiError(400, 'Please select an Account or check Create new Account for Udhar entry');
  }

  const saleDate = req.body.saleDate || sale.saleDate || new Date().toISOString().slice(0, 10);
  const notes = String(req.body.notes || '').trim() || null;

  await sequelize.transaction(async (transaction) => {
    let linkedAccount = null;
    if (accountId) {
      linkedAccount = await Account.findByPk(accountId, { transaction });
      if (!linkedAccount) {
        throw new ApiError(404, 'Selected account not found');
      }
    }

    const customerName =
      String(req.body.customerName || '').trim() || linkedAccount?.name || '';
    if (!customerName) {
      throw new ApiError(400, 'Customer name is required');
    }

    const customerPhone =
      String(req.body.customerPhone || '').trim() || linkedAccount?.phone || null;
    const customerAddress =
      String(req.body.customerAddress || '').trim() || linkedAccount?.address || null;

    if (!linkedAccount && createAccount) {
      linkedAccount = await Account.create(
        {
          name: customerName,
          phone: customerPhone,
          address: customerAddress,
        },
        { transaction }
      );
    }

    let invoiceNumber = req.body.invoiceNumber ? Number(req.body.invoiceNumber) : sale.invoiceNumber;
    if (!Number.isInteger(invoiceNumber) || invoiceNumber <= 0) {
      throw new ApiError(400, 'Invoice number must be a positive whole number');
    }
    if (invoiceNumber !== sale.invoiceNumber) {
      const existing = await Sale.findOne({
        where: { invoiceNumber, id: { [Op.ne]: sale.id } },
        paranoid: false,
        transaction,
      });
      if (existing) {
        throw new ApiError(409, `Invoice No. ${String(invoiceNumber).padStart(4, '0')} already exists`);
      }
    }

    const oldAccountId = sale.accountId;
    let accountTransactionId = sale.accountTransactionId || null;
    const wantsTx = linkedAccount && (paymentType === 'UDHAR' || paymentType === 'JAMA') && totalAmount > 0;
    const txNote = `Bill #${String(invoiceNumber).padStart(4, '0')}${notes ? ` - ${notes}` : ''}`;

    if (wantsTx) {
      if (accountTransactionId) {
        const existingTx = await AccountTransaction.findByPk(accountTransactionId, { transaction });
        if (existingTx) {
          existingTx.accountId = linkedAccount.id;
          existingTx.type = paymentType;
          existingTx.amount = totalAmount;
          existingTx.note = txNote;
          existingTx.transactionDate = saleDate;
          await existingTx.save({ transaction });
        } else {
          const createdTx = await AccountTransaction.create(
            {
              accountId: linkedAccount.id,
              type: paymentType,
              amount: totalAmount,
              note: txNote,
              transactionDate: saleDate,
            },
            { transaction }
          );
          accountTransactionId = createdTx.id;
        }
      } else {
        const createdTx = await AccountTransaction.create(
          {
            accountId: linkedAccount.id,
            type: paymentType,
            amount: totalAmount,
            note: txNote,
            transactionDate: saleDate,
          },
          { transaction }
        );
        accountTransactionId = createdTx.id;
      }

      linkedAccount.changed('updatedAt', true);
      await linkedAccount.save({ transaction });
    } else if (accountTransactionId) {
      await AccountTransaction.destroy({
        where: { id: accountTransactionId },
        transaction,
      });
      accountTransactionId = null;
    }

    if (oldAccountId && (!linkedAccount || oldAccountId !== linkedAccount.id)) {
      const prevAccount = await Account.findByPk(oldAccountId, { transaction });
      if (prevAccount) {
        prevAccount.changed('updatedAt', true);
        await prevAccount.save({ transaction });
      }
    }

    await sale.update(
      {
        invoiceNumber,
        saleDate,
        customerName,
        customerPhone,
        customerAddress,
        accountId: linkedAccount ? linkedAccount.id : null,
        paymentType,
        accountTransactionId,
        totalAmount,
        notes,
      },
      { transaction }
    );

    await adjustStockForItems(sale.items || [], 1, transaction);
    await SaleItem.destroy({ where: { saleId: sale.id }, transaction });
    await SaleItem.bulkCreate(
      parsedItems.map((item) => ({ ...item, saleId: sale.id })),
      { transaction }
    );
    await adjustStockForItems(parsedItems, -1, transaction);
  });

  const updatedSale = await Sale.findByPk(sale.id, {
    include: [
      { model: SaleItem, as: 'items' },
      { model: Account, as: 'account', attributes: ['id', 'name', 'phone'] },
    ],
    order: [
      [{ model: SaleItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: SaleItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  res.status(200).json(new ApiResponse(200, updatedSale, 'Bill updated successfully'));
});

export const deleteSale = asyncHandler(async (req, res) => {
  const sale = await Sale.findByPk(req.params.id, {
    include: [{ model: SaleItem, as: 'items' }],
  });
  if (!sale) {
    throw new ApiError(404, 'Bill not found');
  }

  await sequelize.transaction(async (transaction) => {
    await adjustStockForItems(sale.items || [], 1, transaction);
    if (sale.accountTransactionId) {
      await AccountTransaction.destroy({
        where: { id: sale.accountTransactionId },
        transaction,
      });
    }
    await sale.destroy({ transaction });
  });

  res.status(200).json(new ApiResponse(200, null, 'Bill deleted'));
});

