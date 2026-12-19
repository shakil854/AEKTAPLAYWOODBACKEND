import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { User } = db;

export const PAGE_PERMISSIONS = ['sell', 'accounts', 'stock', 'orders'];
export const ACTION_SUFFIXES = ['add', 'edit', 'delete'];
export const ALL_PERMISSIONS = [
  ...PAGE_PERMISSIONS,
  ...PAGE_PERMISSIONS.flatMap((mod) => ACTION_SUFFIXES.map((act) => `${mod}.${act}`)),
];

export function normalizePermissions(rawPermissions, role = 'user') {
  if (role === 'admin') {
    return [...ALL_PERMISSIONS];
  }
  if (!Array.isArray(rawPermissions)) {
    return [...ALL_PERMISSIONS];
  }
  const allowed = new Set(ALL_PERMISSIONS);
  return [...new Set(rawPermissions.map((p) => String(p).trim().toLowerCase()).filter((p) => allowed.has(p)))];
}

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
    attributes: ['id', 'name', 'email', 'role', 'permissions', 'isActive', 'lastLoginAt'],
  });

  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account not found or inactive.');
  }

  user.setDataValue('permissions', normalizePermissions(user.permissions, user.role));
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

export function requirePermission(...allowedPermissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (req.user.role === 'admin') {
      return next();
    }
    const userPerms = normalizePermissions(req.user.permissions, req.user.role);
    const hasAny = allowedPermissions.some((perm) => userPerms.includes(perm));
    if (!hasAny) {
      return next(new ApiError(403, 'You do not have permission to access this section.'));
    }
    return next();
  };
}

