import env from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  const payload = {
    success: false,
    statusCode,
    message,
    ...(err.errors?.length ? { errors: err.errors } : {}),
    ...(env.nodeEnv === 'development' && err.stack ? { stack: err.stack } : {}),
  };

  res.status(statusCode).json(payload);
}

