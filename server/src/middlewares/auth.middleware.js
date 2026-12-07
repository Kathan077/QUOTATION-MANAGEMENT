const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Extracts a JWT Bearer token from the Authorization header or accessToken cookie.
 */
const extractTokenFromRequest = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.accessToken) {
    return req.cookies.accessToken;
  }
  return null;
};

/**
 * Verifies the access JWT, loads the live user record, and enforces active account status.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractTokenFromRequest(req);
  if (!token) {
    throw ApiError.unauthorized('Authentication token is required', 'AUTH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwt.accessSecret);
  } catch (error) {
    throw ApiError.unauthorized('Invalid or expired authentication token', 'AUTH_TOKEN_INVALID');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists', 'USER_NOT_FOUND');
  }

  if (!user.isActive) {
    throw ApiError.forbidden(
      'Your account has been deactivated. Please contact the administrator.',
      'ACCOUNT_DEACTIVATED'
    );
  }

  req.user = user;
  next();
});

module.exports = {
  authenticate,
  extractTokenFromRequest,
};

