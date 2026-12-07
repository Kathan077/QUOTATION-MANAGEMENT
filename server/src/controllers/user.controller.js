const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const userService = require('../services/user.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  return ApiResponse.ok(res, result.items, 'Users fetched successfully', result.meta);
});

const listAssignableEmployees = asyncHandler(async (_req, res) => {
  const employees = await userService.listAssignableEmployees();
  return ApiResponse.ok(res, employees, 'Assignable employees fetched successfully');
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return ApiResponse.ok(res, user, 'User details fetched successfully');
});

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, user, 'User account created successfully');
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser({
    userId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, user, 'User account updated successfully');
});

const updateUserPermissions = asyncHandler(async (req, res) => {
  const user = await userService.updateUserPermissions({
    userId: req.params.id,
    permissions: req.body.permissions,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, user, 'User permissions updated successfully');
});

const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.toggleUserStatus({
    userId: req.params.id,
    isActive: req.body.isActive,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  const label = req.body.isActive ? 'activated' : 'deactivated';
  return ApiResponse.ok(res, user, `User account ${label} successfully`);
});

module.exports = {
  listUsers,
  listAssignableEmployees,
  getUserById,
  createUser,
  updateUser,
  updateUserPermissions,
  toggleUserStatus,
};

