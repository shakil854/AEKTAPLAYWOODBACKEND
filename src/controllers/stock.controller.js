import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { ItemCategory, CategoryVariant, CategorySize, PlyThickness, PlySize } = db;

function toSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function ensureDefaultPlyCategory() {
  let ply = await ItemCategory.findOne({ where: { slug: 'ply' } });
  if (!ply) {
    ply = await ItemCategory.create({
      name: 'Ply',
      gujaratiName: 'પ્લાય',
      slug: 'ply',
      layoutType: 'PLY_TABLE',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    // Preserve any existing PlyThickness / PlySize rows into the generic Ply category
    const [oldThicknesses, oldSizes] = await Promise.all([
      PlyThickness.findAll({ order: [['id', 'ASC']] }),
      PlySize.findAll({ order: [['id', 'ASC']] }),
    ]);

    if (oldThicknesses.length > 0) {
      await CategoryVariant.bulkCreate(
        oldThicknesses.map((t) => ({
          categoryId: ply.id,
          name: t.name,
          rate: t.ratePerSqFt,
          rateUnit: 'sf',
        }))
      );
    }

    if (oldSizes.length > 0) {
      await CategorySize.bulkCreate(
        oldSizes.map((s) => ({
          categoryId: ply.id,
          label: s.label,
          lengthFt: s.lengthFt,
          widthFt: s.widthFt,
          sqFt: s.sqFt,
        }))
      );
    }
  } else if (!ply.gujaratiName) {
    ply.gujaratiName = 'પ્લાય';
    await ply.save();
  }
  return ply;
}

export const listCategories = asyncHandler(async (_req, res) => {
  await ensureDefaultPlyCategory();

  const categories = await ItemCategory.findAll({
    order: [['id', 'ASC']],
  });

  res.status(200).json(new ApiResponse(200, categories, 'Categories fetched'));
});

export const getStockOverview = asyncHandler(async (_req, res) => {
  await ensureDefaultPlyCategory();

  const categories = await ItemCategory.findAll({
    include: [
      { model: CategoryVariant, as: 'variants' },
      { model: CategorySize, as: 'sizes' },
    ],
    order: [
      ['id', 'ASC'],
      [{ model: CategoryVariant, as: 'variants' }, 'id', 'ASC'],
      [{ model: CategorySize, as: 'sizes' }, 'sqFt', 'DESC'],
    ],
  });

  res.status(200).json(new ApiResponse(200, categories, 'Stock overview fetched'));
});

export const createCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const gujaratiName = String(req.body.gujaratiName || '').trim() || null;
  const layoutType = String(req.body.layoutType || 'CUSTOM').trim() || 'CUSTOM';
  const leftColLabel = String(req.body.leftColLabel || '').trim() || 'Thickness & S.F. Bhav';
  const rightColLabel = String(req.body.rightColLabel || '').trim() || 'Size (Feet)';

  if (!name) {
    throw new ApiError(400, 'Category name is required');
  }

  const slug = toSlug(name);
  if (!slug) {
    throw new ApiError(400, 'Please enter a valid category name');
  }

  const existing = await ItemCategory.findOne({ where: { slug } });
  if (existing) {
    throw new ApiError(409, `Category "${name}" already exists`);
  }

  const created = await ItemCategory.create({
    name,
    gujaratiName,
    slug,
    layoutType,
    leftColLabel,
    rightColLabel,
  });

  res.status(201).json(new ApiResponse(201, created, 'Category created'));
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }
  if (category.slug === 'ply') {
    throw new ApiError(400, 'Default Ply category cannot be deleted');
  }

  await category.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Category deleted'));
});

export const getCategoryItems = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const [variants, sizes] = await Promise.all([
    CategoryVariant.findAll({
      where: { categoryId: category.id },
      order: [['id', 'ASC']],
    }),
    CategorySize.findAll({
      where: { categoryId: category.id },
      order: [['sqFt', 'DESC'], ['id', 'ASC']],
    }),
  ]);

  res.status(200).json(new ApiResponse(200, { category, variants, sizes }, 'Category items fetched'));
});

export const createVariant = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const name = String(req.body.name || '').trim();
  const rate = Number(req.body.rate);
  const rateUnit = String(req.body.rateUnit || 'sf').trim() || 'sf';

  if (!name) {
    throw new ApiError(400, 'Name / Thickness is required');
  }
  if (Number.isNaN(rate) || rate < 0) {
    throw new ApiError(400, 'Bhav / Rate must be 0 or greater');
  }

  const created = await CategoryVariant.create({
    categoryId: category.id,
    name,
    rate,
    rateUnit,
  });

  res.status(201).json(new ApiResponse(201, created, 'Item added'));
});

export const updateVariant = asyncHandler(async (req, res) => {
  const variant = await CategoryVariant.findOne({
    where: { id: req.params.variantId, categoryId: req.params.categoryId },
  });
  if (!variant) {
    throw new ApiError(404, 'Item not found');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (!name) throw new ApiError(400, 'Name cannot be empty');
    variant.name = name;
  }

  if (req.body.rate !== undefined) {
    const rate = Number(req.body.rate);
    if (Number.isNaN(rate) || rate < 0) {
      throw new ApiError(400, 'Bhav / Rate must be 0 or greater');
    }
    variant.rate = rate;
  }

  if (req.body.rateUnit !== undefined) {
    variant.rateUnit = String(req.body.rateUnit || 'sf').trim() || 'sf';
  }

  await variant.save();
  res.status(200).json(new ApiResponse(200, variant, 'Item updated'));
});

export const deleteVariant = asyncHandler(async (req, res) => {
  const variant = await CategoryVariant.findOne({
    where: { id: req.params.variantId, categoryId: req.params.categoryId },
  });
  if (!variant) {
    throw new ApiError(404, 'Item not found');
  }

  await variant.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Item deleted'));
});

export const createSize = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const lengthFt = Number(req.body.lengthFt);
  const widthFt = Number(req.body.widthFt);

  if (Number.isNaN(lengthFt) || lengthFt <= 0 || Number.isNaN(widthFt) || widthFt <= 0) {
    throw new ApiError(400, 'Length and width in feet must be greater than 0');
  }

  const sqFt = Number((lengthFt * widthFt).toFixed(2));
  const label = String(req.body.label || '').trim() || `${lengthFt} × ${widthFt} ft`;

  const created = await CategorySize.create({
    categoryId: category.id,
    label,
    lengthFt,
    widthFt,
    sqFt,
  });

  res.status(201).json(new ApiResponse(201, created, 'Size added'));
});

export const deleteSize = asyncHandler(async (req, res) => {
  const size = await CategorySize.findOne({
    where: { id: req.params.sizeId, categoryId: req.params.categoryId },
  });
  if (!size) {
    throw new ApiError(404, 'Size not found');
  }

  await size.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Size deleted'));
});

