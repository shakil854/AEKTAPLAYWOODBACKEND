import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { PlyThickness, PlySize } = db;

export const getPlyOverview = asyncHandler(async (_req, res) => {
  const [thicknesses, sizes] = await Promise.all([
    PlyThickness.findAll({ order: [['id', 'ASC']] }),
    PlySize.findAll({ order: [['sqFt', 'DESC'], ['id', 'ASC']] }),
  ]);

  res.status(200).json(new ApiResponse(200, { thicknesses, sizes }, 'Ply table fetched'));
});

export const createThickness = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const ratePerSqFt = Number(req.body.ratePerSqFt);

  if (!name) {
    throw new ApiError(400, 'Thickness is required (e.g. 18 mm)');
  }
  if (Number.isNaN(ratePerSqFt) || ratePerSqFt < 0) {
    throw new ApiError(400, 'S.F. Bhav must be 0 or greater');
  }

  const existing = await PlyThickness.findOne({ where: { name } });
  if (existing) {
    throw new ApiError(409, `Thickness "${name}" already exists`);
  }

  const created = await PlyThickness.create({ name, ratePerSqFt });
  res.status(201).json(new ApiResponse(201, created, 'Thickness added'));
});

export const updateThickness = asyncHandler(async (req, res) => {
  const thickness = await PlyThickness.findByPk(req.params.id);
  if (!thickness) {
    throw new ApiError(404, 'Thickness not found');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (!name) throw new ApiError(400, 'Thickness cannot be empty');
    thickness.name = name;
  }

  if (req.body.ratePerSqFt !== undefined) {
    const ratePerSqFt = Number(req.body.ratePerSqFt);
    if (Number.isNaN(ratePerSqFt) || ratePerSqFt < 0) {
      throw new ApiError(400, 'S.F. Bhav must be 0 or greater');
    }
    thickness.ratePerSqFt = ratePerSqFt;
  }

  await thickness.save();
  res.status(200).json(new ApiResponse(200, thickness, 'Thickness updated'));
});

export const deleteThickness = asyncHandler(async (req, res) => {
  const thickness = await PlyThickness.findByPk(req.params.id);
  if (!thickness) {
    throw new ApiError(404, 'Thickness not found');
  }
  await thickness.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Thickness deleted'));
});

export const createSize = asyncHandler(async (req, res) => {
  const lengthFt = Number(req.body.lengthFt);
  const widthFt = Number(req.body.widthFt);

  if (Number.isNaN(lengthFt) || lengthFt <= 0 || Number.isNaN(widthFt) || widthFt <= 0) {
    throw new ApiError(400, 'Length and width in feet must be greater than 0');
  }

  const sqFt = Number((lengthFt * widthFt).toFixed(2));
  const label = String(req.body.label || '').trim() || `${lengthFt} × ${widthFt} ft`;

  const created = await PlySize.create({
    label,
    lengthFt,
    widthFt,
    sqFt,
  });

  res.status(201).json(new ApiResponse(201, created, 'Size added'));
});

export const deleteSize = asyncHandler(async (req, res) => {
  const size = await PlySize.findByPk(req.params.id);
  if (!size) {
    throw new ApiError(404, 'Size not found');
  }
  await size.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Size deleted'));
});
