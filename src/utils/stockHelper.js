import db from '../models/index.js';

const { CategoryStock, CategorySize, ItemCategory, CategoryVariant } = db;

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

    let sizeId = item.sizeId ? Number(item.sizeId) : null;
    const delta = Number((qty * direction).toFixed(2));

    const [catExists, varExists] = await Promise.all([
      ItemCategory.findByPk(categoryId, { paranoid: false, transaction }),
      CategoryVariant.findByPk(variantId, { paranoid: false, transaction }),
    ]);
    if (!catExists || !varExists) continue;

    if (sizeId) {
      let customSize = await CategorySize.findByPk(sizeId, { paranoid: false, transaction });
      if (!customSize && item.sizeLabel) {
        const cleanLabel = String(item.sizeLabel).trim().slice(0, 60);
        if (cleanLabel) {
          customSize = await CategorySize.findOne({
            where: { categoryId, label: cleanLabel },
            paranoid: false,
            transaction,
          });
          if (customSize) {
            sizeId = customSize.id;
          }
        }
      }

      if (!customSize) {
        if (direction < 0) {
          // Size was already hard-deleted and not recreated; nothing left to subtract
          continue;
        }
        if (item.sizeLabel) {
          const recreated = await CategorySize.create(
            {
              categoryId,
              label: String(item.sizeLabel).trim().slice(0, 60),
              lengthFt: Number(item.lengthVal) || 0,
              widthFt: Number(item.widthVal) || 0,
              sqFt: Number(item.sqFt) || 0,
              isCustomOrderSize: true,
            },
            { transaction }
          );
          sizeId = recreated.id;
        } else {
          sizeId = null;
        }
      } else if (direction > 0 && customSize.deletedAt) {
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

