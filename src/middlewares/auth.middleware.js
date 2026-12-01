import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { User } = db;

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please login.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwt.secret);
  } catch {
    throw new ApiError(401, 'Invalid or expired session. Please login again.');
  }

  const user = await User.findByPk(decoded.id, {
    attributes: ['id', 'name', 'email', 'role', 'isActive', 'lastLoginAt'],
  });

  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account not found or inactive.');
  }

  req.user = user;
  next();
});

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}

