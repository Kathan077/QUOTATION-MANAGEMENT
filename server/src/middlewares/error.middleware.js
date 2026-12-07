const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');
const { env } = require('../config/env');

/**
 * Handles unmatched routes cleanly with a 404 ApiError.
 */
const notFoundHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
};

/**
 * Normalizes Mongoose, JWT, and Multer errors into structured ApiError instances.
 */
const normalizeError = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid ${err.path}: ${err.value}`, [], 'INVALID_ID');
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return ApiError.badRequest('Database validation failed', details, 'VALIDATION_ERROR');
  }

  if (err.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = duplicateFields.join(', ') || 'field';
    return ApiError.conflict(`Duplicate value for ${fieldLabel}`, 'DUPLICATE_KEY');
  }

  if (err.code === 112 || err.codeName === 'WriteConflict') {
    return ApiError.conflict('Concurrent modification conflict; please retry', 'WRITE_CONFLICT');
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Invalid or expired authentication token', 'INVALID_TOKEN');
  }

  if (err.name === 'MulterError') {
    return ApiError.badRequest(`File upload error: ${err.message}`, [], 'UPLOAD_ERROR');
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode >= 500 && env.isProduction ? 'Internal server error' : err.message;
  return new ApiError(statusCode, message || 'Internal server error', [], 'INTERNAL_ERROR', err.stack);
};

/**
 * Global Express error handling middleware.
 */
const errorHandler = (err, req, res, _next) => {
  const normalized = normalizeError(err);

  if (normalized.statusCode >= 500) {
    logger.error(normalized.message, {
      method: req.method,
      path: req.originalUrl,
      code: normalized.code,
      stack: err.stack,
    });
  } else {
    logger.warn(normalized.message, {
      method: req.method,
      path: req.originalUrl,
      statusCode: normalized.statusCode,
      code: normalized.code,
    });
  }

  const responsePayload = {
    success: false,
    statusCode: normalized.statusCode,
    message: normalized.message,
    code: normalized.code,
    timestamp: new Date().toISOString(),
  };

  if (normalized.errors && normalized.errors.length > 0) {
    responsePayload.errors = normalized.errors;
  }

  if (!env.isProduction && err.stack) {
    responsePayload.stack = err.stack;
  }

  res.status(normalized.statusCode).json(responsePayload);
};

module.exports = {
  notFoundHandler,
  errorHandler,
};

