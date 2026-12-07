const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const { env } = require('../config/env');
const { ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { recordActivity } = require('./activityLog.service');

const MAX_ACTIVE_SESSIONS = 10;

const sanitizeUser = (userDoc) => {
  if (!userDoc) return null;
  const userObj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete userObj.password;
  delete userObj.refreshTokenHash;
  delete userObj.refreshTokenHashes;
  return userObj;
};

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const generateTokens = (user) => {
  const accessToken = jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      jti: crypto.randomUUID(),
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );

  const refreshToken = jwt.sign(
    {
      sub: String(user._id),
      type: 'refresh',
      jti: crypto.randomUUID(),
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );

  return { accessToken, refreshToken };
};

/**
 * Authenticates an Administrator or Employee account and issues access/refresh tokens.
 */
const login = async ({ email, password, reqMeta }) => {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user) {
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw ApiError.forbidden(
      'Your account has been deactivated. Please contact the administrator.',
      'ACCOUNT_DEACTIVATED'
    );
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const { accessToken, refreshToken } = generateTokens(user);
  const tokenHash = hashToken(refreshToken);

  await User.updateOne(
    { _id: user._id },
    {
      $set: { refreshTokenHash: tokenHash, lastLoginAt: new Date() },
      $push: {
        refreshTokenHashes: {
          $each: [{ tokenHash, createdAt: new Date() }],
          $slice: -MAX_ACTIVE_SESSIONS,
        },
      },
    }
  );

  await recordActivity({
    actor: user,
    module: ACTIVITY_MODULES.AUTH,
    action: ACTIVITY_ACTIONS.LOGIN,
    entityId: user._id,
    entityRef: user.email,
    description: `${user.name} logged in`,
    reqMeta,
  });

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

/**
 * Atomically consumes and rotates a refresh token across concurrent multi-device sessions.
 */
const refreshTokens = async ({ rawRefreshToken }) => {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('Refresh token is required', 'REFRESH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = jwt.verify(rawRefreshToken, env.jwt.refreshSecret);
  } catch (error) {
    throw ApiError.unauthorized('Invalid or expired refresh token', 'REFRESH_TOKEN_INVALID');
  }

  const candidateHash = hashToken(rawRefreshToken);

  // Atomically verify and consume the presented refresh token to prevent replay races
  let user = await User.findOneAndUpdate(
    {
      _id: decoded.sub,
      isActive: true,
      'refreshTokenHashes.tokenHash': candidateHash,
    },
    {
      $pull: { refreshTokenHashes: { tokenHash: candidateHash } },
    },
    { new: true }
  );

  if (!user) {
    const existing = await User.findById(decoded.sub).select('isActive');
    if (!existing) {
      throw ApiError.unauthorized('User account no longer exists', 'USER_NOT_FOUND');
    }
    if (!existing.isActive) {
      throw ApiError.forbidden(
        'Your account has been deactivated. Please contact the administrator.',
        'ACCOUNT_DEACTIVATED'
      );
    }
    throw ApiError.unauthorized('Refresh token is invalid or revoked', 'REFRESH_TOKEN_REVOKED');
  }

  const { accessToken, refreshToken } = generateTokens(user);
  const newTokenHash = hashToken(refreshToken);

  await User.updateOne(
    { _id: user._id },
    {
      $set: { refreshTokenHash: newTokenHash },
      $push: {
        refreshTokenHashes: {
          $each: [{ tokenHash: newTokenHash, createdAt: new Date() }],
          $slice: -MAX_ACTIVE_SESSIONS,
        },
      },
    }
  );

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

/**
 * Atomically revokes the current session refresh token (or all sessions if none specified).
 */
const logout = async ({ userId, rawRefreshToken = null, reqMeta }) => {
  let user;
  if (rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    user = await User.findByIdAndUpdate(
      userId,
      { $pull: { refreshTokenHashes: { tokenHash } } },
      { new: true }
    );
  } else {
    user = await User.findByIdAndUpdate(
      userId,
      { $set: { refreshTokenHash: null, refreshTokenHashes: [] } },
      { new: true }
    );
  }

  if (user) {
    await recordActivity({
      actor: user,
      module: ACTIVITY_MODULES.AUTH,
      action: ACTIVITY_ACTIONS.LOGOUT,
      entityId: user._id,
      entityRef: user.email,
      description: `${user.name} logged out`,
      reqMeta,
    });
  }
};

/**
 * Returns the authenticated user's profile and effective permissions.
 */
const getCurrentUser = async ({ userId }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User account not found');
  }
  return sanitizeUser(user);
};

/**
 * Changes the authenticated user's password and revokes all prior refresh sessions.
 */
const changePassword = async ({ userId, currentPassword, newPassword, reqMeta }) => {
  const user = await User.findById(userId).select('+password +refreshTokenHash +refreshTokenHashes');
  if (!user) {
    throw ApiError.notFound('User account not found');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw ApiError.badRequest('Current password is incorrect', [], 'INVALID_CURRENT_PASSWORD');
  }

  user.password = newPassword;
  const { accessToken, refreshToken } = generateTokens(user);
  user.refreshTokenHashes = [{ tokenHash: hashToken(refreshToken), createdAt: new Date() }];
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  await recordActivity({
    actor: user,
    module: ACTIVITY_MODULES.AUTH,
    action: ACTIVITY_ACTIONS.PASSWORD_CHANGE,
    entityId: user._id,
    entityRef: user.email,
    description: `${user.name} changed their password`,
    reqMeta,
  });

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

module.exports = {
  sanitizeUser,
  login,
  refreshTokens,
  logout,
  getCurrentUser,
  changePassword,
};

