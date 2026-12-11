import db from '../models/index.js';

const { CategoryStock, CategorySize } = db;

/**
 * Adjusts CategoryStock quantities for a list of sale or purchase order items.
 * @param {Array} items - Items containing categoryId, variantId, sizeId, and quantity.
 * @param {number} direction - +1 to add stock, -1 to deduct stock.
 * @param {import('sequelize').Transaction} transaction - Active Sequelize transaction.
 */
export async function adjustStockForItems(items, direction, transaction) {
  for (const item of items) {
    const categoryId = item.categoryId ? Number(item.categoryId) : null;
    const variantId = item.variantId ? Number(item.variantId) : null;
    if (!categoryId || !variantId) continue;

    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    const sizeId = item.sizeId ? Number(item.sizeId) : null;
    const delta = Number((qty * direction).toFixed(2));

    if (direction > 0 && sizeId) {
      const customSize = await CategorySize.findByPk(sizeId, { paranoid: false, transaction });
      if (customSize?.deletedAt) {
        await customSize.restore({ transaction });
      }
    }

    const existing = await CategoryStock.findOne({
      where: {
        categoryId,
        variantId,
        sizeId,
      },
      paranoid: false,
      transaction,
    });

    if (existing) {
      if (existing.deletedAt) {
        if (direction > 0) {
          await existing.restore({ transaction });
          await existing.update({ quantity: delta }, { transaction });
        }
        continue;
      }
      const nextQty = Number((Number(existing.quantity || 0) + delta).toFixed(2));
      if (direction < 0 && nextQty <= 0 && sizeId) {
        const customSize = await CategorySize.findByPk(sizeId, { transaction });
        if (customSize?.isCustomOrderSize) {
          await existing.destroy({ transaction });
          await customSize.destroy({ transaction });
          continue;
        }
      }
      await existing.update({ quantity: nextQty }, { transaction });
    } else {
      await CategoryStock.create(
        {
          categoryId,
          variantId,
          sizeId,
          quantity: delta,
        },
        { transaction }
      );
    }
  }
}

