import { Op } from 'sequelize';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { adjustStockForItems } from '../utils/stockHelper.js';

const { sequelize, PurchaseOrder, PurchaseOrderItem, Vendor, CategorySize } = db;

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
    doorSpec: raw.doorSpec && typeof raw.doorSpec === 'object' ? raw.doorSpec : null,
    sortOrder: index,
  };
}

export const listVendors = asyncHandler(async (_req, res) => {
  const vendors = await Vendor.findAll({
    order: [
      ['name', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  res.status(200).json(new ApiResponse(200, vendors, 'Vendors fetched'));
});

export const createVendor = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    throw new ApiError(400, 'Vendor name is required');
  }
  const phone = String(req.body.phone || '').trim() || null;
  const address = String(req.body.address || '').trim() || null;
  const notes = String(req.body.notes || '').trim() || null;

  const vendor = await Vendor.create({ name, phone, address, notes });
  res.status(201).json(new ApiResponse(201, vendor, 'Vendor saved'));
});

export const updateVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findByPk(req.params.vendorId);
  if (!vendor) {
    throw new ApiError(404, 'Vendor not found');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (!name) throw new ApiError(400, 'Vendor name is required');
    vendor.name = name;
  }
  if (req.body.phone !== undefined) vendor.phone = String(req.body.phone || '').trim() || null;
  if (req.body.address !== undefined) vendor.address = String(req.body.address || '').trim() || null;
  if (req.body.notes !== undefined) vendor.notes = String(req.body.notes || '').trim() || null;

  await vendor.save();
  res.status(200).json(new ApiResponse(200, vendor, 'Vendor updated'));
});

export const deleteVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findByPk(req.params.vendorId);
  if (!vendor) {
    throw new ApiError(404, 'Vendor not found');
  }
  await vendor.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Vendor deleted'));
});

export const getVendorSummary = asyncHandler(async (req, res) => {
  const startDate = String(req.query.startDate || '').trim();
  const endDate = String(req.query.endDate || '').trim();
  const status = String(req.query.status || '').trim().toUpperCase();

  const where = {};
  if (startDate && endDate) {
    where.orderDate = { [Op.between]: [startDate, endDate] };
  } else if (startDate) {
    where.orderDate = { [Op.gte]: startDate };
  } else if (endDate) {
    where.orderDate = { [Op.lte]: endDate };
  }

  if (status === 'PENDING' || status === 'COMPLETED') {
    where.status = status;
  }

  const orders = await PurchaseOrder.findAll({
    where,
    include: [{ model: PurchaseOrderItem, as: 'items' }],
    order: [
      ['orderDate', 'DESC'],
      ['orderNumber', 'DESC'],
    ],
  });

  const vendorMap = new Map();

  for (const order of orders) {
    const plain = order.get({ plain: true });
    const name = String(plain.vendorName || '').trim() || 'Unknown Vendor';
    const key = plain.vendorId ? `id:${plain.vendorId}` : `name:${name.toLowerCase()}`;

    if (!vendorMap.has(key)) {
      vendorMap.set(key, {
        key,
        vendorId: plain.vendorId || null,
        vendorName: name,
        vendorPhone: plain.vendorPhone || '',
        vendorAddress: plain.vendorAddress || '',
        totalOrders: 0,
        completedOrders: 0,
        pendingOrders: 0,
        totalQty: 0,
        itemsMap: new Map(),
      });
    }

    const entry = vendorMap.get(key);
    if (!entry.vendorPhone && plain.vendorPhone) entry.vendorPhone = plain.vendorPhone;
    if (!entry.vendorAddress && plain.vendorAddress) entry.vendorAddress = plain.vendorAddress;

    entry.totalOrders += 1;
    if (plain.status === 'COMPLETED') {
      entry.completedOrders += 1;
    } else {
      entry.pendingOrders += 1;
    }

    for (const item of plain.items || []) {
      const qty = Number(item.quantity) || 0;
      entry.totalQty = Number((entry.totalQty + qty).toFixed(2));
      const itemKey = `${item.itemName}__${item.sizeLabel || ''}`;
      if (!entry.itemsMap.has(itemKey)) {
        entry.itemsMap.set(itemKey, {
          itemName: item.itemName,
          sizeLabel: item.sizeLabel || null,
          quantity: 0,
        });
      }
      const agg = entry.itemsMap.get(itemKey);
      agg.quantity = Number((agg.quantity + qty).toFixed(2));
    }
  }

  const vendors = Array.from(vendorMap.values())
    .map(({ itemsMap, ...rest }) => ({
      ...rest,
      items: Array.from(itemsMap.values()).sort((a, b) => b.quantity - a.quantity),
    }))
    .sort((a, b) => b.totalQty - a.totalQty);

  const summary = vendors.reduce(
    (acc, v) => {
      acc.totalVendors += 1;
      acc.totalOrders += v.totalOrders;
      acc.totalQty = Number((acc.totalQty + v.totalQty).toFixed(2));
      return acc;
    },
    { totalVendors: 0, totalOrders: 0, totalQty: 0 }
  );

  res.status(200).json(new ApiResponse(200, { summary, vendors }, 'Vendor summary fetched'));
});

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

  const vendorId = req.body.vendorId ? Number(req.body.vendorId) : null;
  const createVendor = Boolean(req.body.createVendor) && !vendorId;
  const parsedItems = rawItems.map((item, idx) => parseOrderItem(item, idx));
  const orderDate = req.body.orderDate || new Date().toISOString().slice(0, 10);
  const notes = String(req.body.notes || '').trim() || null;

  const createdOrder = await sequelize.transaction(async (transaction) => {
    let linkedVendor = null;
    if (vendorId) {
      linkedVendor = await Vendor.findByPk(vendorId, { transaction });
      if (!linkedVendor) {
        throw new ApiError(404, 'Selected vendor not found');
      }
    }

    const vendorName = String(req.body.vendorName || '').trim() || linkedVendor?.name || '';
    if (!vendorName) {
      throw new ApiError(400, 'Vendor name is required');
    }

    const vendorPhone = String(req.body.vendorPhone || '').trim() || linkedVendor?.phone || null;
    const vendorAddress =
      String(req.body.vendorAddress || '').trim() || linkedVendor?.address || null;

    if (!linkedVendor && createVendor) {
      linkedVendor = await Vendor.create(
        {
          name: vendorName,
          phone: vendorPhone,
          address: vendorAddress,
        },
        { transaction }
      );
    }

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
        vendorId: linkedVendor ? linkedVendor.id : null,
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
    const items = order.items || [];
    for (const item of items) {
      if (item.categoryId && item.variantId && !item.sizeId && item.sizeLabel) {
        const cleanLabel = String(item.sizeLabel).trim().slice(0, 60);
        if (cleanLabel) {
          let existingSize = await CategorySize.findOne({
            where: { categoryId: item.categoryId, label: cleanLabel },
            paranoid: false,
            transaction,
          });
          if (existingSize?.deletedAt) {
            await existingSize.restore({ transaction });
          }
          if (!existingSize) {
            const len = Number(item.lengthVal) || 0;
            const wid = Number(item.widthVal) || 0;
            const sq = Number(item.sqFt) || (len > 0 && wid > 0 ? Number(((len * wid) / 144).toFixed(2)) : 0);
            existingSize = await CategorySize.create(
              {
                categoryId: item.categoryId,
                label: cleanLabel,
                lengthFt: len,
                widthFt: wid,
                sqFt: sq,
                isCustomOrderSize: true,
              },
              { transaction }
            );
          }
          item.sizeId = existingSize.id;
          await item.save({ transaction });
        }
      }
    }

    await adjustStockForItems(items, 1, transaction);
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

