import { Op } from 'sequelize';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { adjustStockForItems } from '../utils/stockHelper.js';

const { sequelize, PurchaseOrder, PurchaseOrderItem } = db;

function toPositiveOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (Number.isNaN(num) || num <= 0) return null;
  return num;
}

function parseOrderItem(raw, index) {
  const itemName = String(raw.itemName || '').trim();
  if (!itemName) {
    throw new ApiError(400, `Item #${index + 1}: Item name is required`);
  }

  const quantity = Number(raw.quantity);
  if (Number.isNaN(quantity) || quantity <= 0) {
    throw new ApiError(400, `Item #${index + 1}: Quantity must be greater than 0`);
  }

  const rateUnit = String(raw.rateUnit || 'pis').trim() || 'pis';
  const sizeUnit = raw.sizeUnit === 'in' || raw.sizeUnit === 'ft' ? raw.sizeUnit : null;
  const lengthVal = toPositiveOrNull(raw.lengthVal);
  const widthVal = toPositiveOrNull(raw.widthVal);
  const feetPerPiece = toPositiveOrNull(raw.feetPerPiece);

  let sqFt = toPositiveOrNull(raw.sqFt);
  if (rateUnit === 'sf' && lengthVal && widthVal) {
    sqFt =
      sizeUnit === 'in'
        ? Number(((lengthVal * widthVal) / 144).toFixed(2))
        : Number((lengthVal * widthVal).toFixed(2));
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
    sortOrder: index,
  };
}

export const getNextOrderNumber = asyncHandler(async (_req, res) => {
  const maxOrder = await PurchaseOrder.max('orderNumber', { paranoid: false });
  const nextOrderNumber = maxOrder ? Number(maxOrder) + 1 : 1;
  res.status(200).json(new ApiResponse(200, { nextOrderNumber }, 'Next order number fetched'));
});

export const listPurchaseOrders = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || '').trim().toUpperCase();

  const where = {};

  if (search) {
    where[Op.or] = [
      { vendorName: { [Op.like]: `%${search}%` } },
      { vendorPhone: { [Op.like]: `%${search}%` } },
      ...(Number.isInteger(Number(search)) ? [{ orderNumber: Number(search) }] : []),
    ];
  }

  if (status === 'PENDING' || status === 'COMPLETED') {
    where.status = status;
  }

  const orders = await PurchaseOrder.findAll({
    where,
    include: [{ model: PurchaseOrderItem, as: 'items' }],
    order: [
      ['orderNumber', 'DESC'],
      ['id', 'DESC'],
      [{ model: PurchaseOrderItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: PurchaseOrderItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  res.status(200).json(new ApiResponse(200, orders, 'Purchase orders fetched'));
});

export const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: PurchaseOrderItem, as: 'items' }],
    order: [
      [{ model: PurchaseOrderItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: PurchaseOrderItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  if (!order) {
    throw new ApiError(404, 'Purchase order not found');
  }

  res.status(200).json(new ApiResponse(200, order, 'Purchase order fetched'));
});

export const createPurchaseOrder = asyncHandler(async (req, res) => {
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    throw new ApiError(400, 'Please add at least one item to the order');
  }

  const vendorName = String(req.body.vendorName || '').trim();
  if (!vendorName) {
    throw new ApiError(400, 'Vendor name is required');
  }

  const parsedItems = rawItems.map((item, idx) => parseOrderItem(item, idx));
  const orderDate = req.body.orderDate || new Date().toISOString().slice(0, 10);
  const vendorPhone = String(req.body.vendorPhone || '').trim() || null;
  const vendorAddress = String(req.body.vendorAddress || '').trim() || null;
  const notes = String(req.body.notes || '').trim() || null;

  const createdOrder = await sequelize.transaction(async (transaction) => {
    let orderNumber = req.body.orderNumber ? Number(req.body.orderNumber) : null;
    if (orderNumber !== null) {
      if (!Number.isInteger(orderNumber) || orderNumber <= 0) {
        throw new ApiError(400, 'Order number must be a positive whole number');
      }
      const existing = await PurchaseOrder.findOne({
        where: { orderNumber },
        paranoid: false,
        transaction,
      });
      if (existing) {
        throw new ApiError(409, `Order No. ${String(orderNumber).padStart(4, '0')} already exists`);
      }
    } else {
      const maxOrder = await PurchaseOrder.max('orderNumber', { paranoid: false, transaction });
      orderNumber = maxOrder ? Number(maxOrder) + 1 : 1;
    }

    const order = await PurchaseOrder.create(
      {
        orderNumber,
        orderDate,
        vendorName,
        vendorPhone,
        vendorAddress,
        status: 'PENDING',
        notes,
        createdBy: req.user?.id || null,
      },
      { transaction }
    );

    await PurchaseOrderItem.bulkCreate(
      parsedItems.map((item) => ({ ...item, purchaseOrderId: order.id })),
      { transaction }
    );

    return order;
  });

  const fullOrder = await PurchaseOrder.findByPk(createdOrder.id, {
    include: [{ model: PurchaseOrderItem, as: 'items' }],
    order: [
      [{ model: PurchaseOrderItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: PurchaseOrderItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  res.status(201).json(new ApiResponse(201, fullOrder, 'Purchase order created'));
});

export const completePurchaseOrder = asyncHandler(async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: PurchaseOrderItem, as: 'items' }],
  });

  if (!order) {
    throw new ApiError(404, 'Purchase order not found');
  }

  if (order.status === 'COMPLETED') {
    throw new ApiError(400, 'This order is already completed');
  }

  await sequelize.transaction(async (transaction) => {
    await adjustStockForItems(order.items || [], 1, transaction);
    await order.update(
      {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
      { transaction }
    );
  });

  const updated = await PurchaseOrder.findByPk(order.id, {
    include: [{ model: PurchaseOrderItem, as: 'items' }],
    order: [
      [{ model: PurchaseOrderItem, as: 'items' }, 'sortOrder', 'ASC'],
      [{ model: PurchaseOrderItem, as: 'items' }, 'id', 'ASC'],
    ],
  });

  res.status(200).json(new ApiResponse(200, updated, 'Order completed and stock updated'));
});

export const deletePurchaseOrder = asyncHandler(async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: PurchaseOrderItem, as: 'items' }],
  });
  if (!order) {
    throw new ApiError(404, 'Purchase order not found');
  }

  await sequelize.transaction(async (transaction) => {
    if (order.status === 'COMPLETED') {
      await adjustStockForItems(order.items || [], -1, transaction);
    }
    await order.destroy({ transaction });
  });

  res.status(200).json(new ApiResponse(200, null, 'Purchase order deleted'));
});

