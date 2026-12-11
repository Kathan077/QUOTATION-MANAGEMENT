const { env } = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const authService = require('../services/auth.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.isCrossSiteHttps,
  sameSite: env.isCrossSiteHttps ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: `${env.apiPrefix}/auth`,
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login({
    email: req.body.email,
    password: req.body.password,
    reqMeta: extractRequestMeta(req),
  });

  res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());

  return ApiResponse.ok(res, result, 'Logged in successfully');
});

const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.body?.refreshToken || req.cookies?.refreshToken;
  const result = await authService.refreshTokens({ rawRefreshToken });

  res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());

  return ApiResponse.ok(res, result, 'Session refreshed successfully');
});

const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.body?.refreshToken || req.cookies?.refreshToken || null;
  await authService.logout({
    userId: req.user._id,
    rawRefreshToken,
    reqMeta: extractRequestMeta(req),
  });

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: env.isCrossSiteHttps,
    sameSite: env.isCrossSiteHttps ? 'none' : 'lax',
    path: `${env.apiPrefix}/auth`,
  });

  return ApiResponse.ok(res, null, 'Logged out successfully');
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser({ userId: req.user._id });
  return ApiResponse.ok(res, { user }, 'Current user fetched successfully');
});

const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword({
    userId: req.user._id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    reqMeta: extractRequestMeta(req),
  });

  res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());

  return ApiResponse.ok(res, result, 'Password changed successfully');
});

module.exports = {
  login,
  refresh,
  logout,
  me,
  changePassword,
};


