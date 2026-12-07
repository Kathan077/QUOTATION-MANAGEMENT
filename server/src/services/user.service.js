const User = require('../models/User.model');
const { USER_ROLES, ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
const { buildPermissions } = require('../config/permissions');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const { sanitizeUser } = require('./auth.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Ensures the system always retains at least one active Administrator account.
 */
const ensureRemainingActiveAdmin = async (targetUser) => {
  if (targetUser.role !== USER_ROLES.ADMIN || !targetUser.isActive) {
    return;
  }

  const activeAdminCount = await User.countDocuments({
    role: USER_ROLES.ADMIN,
    isActive: true,
    _id: { $ne: targetUser._id },
  });

  if (activeAdminCount === 0) {
    throw ApiError.badRequest(
      'Cannot deactivate or demote the last active administrator account',
      [],
      'LAST_ADMIN_PROTECTED'
    );
  }
};

/**
 * Lists users with pagination, search, and role/status filtering.
 */
const listUsers = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query, [
    'name',
    'email',
    'role',
    'createdAt',
    'lastLoginAt',
  ]);

  const filter = {};
  if (query.role) {
    filter.role = query.role;
  }
  if (typeof query.isActive === 'boolean') {
    filter.isActive = query.isActive;
  }
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { designation: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  return {
    items: items.map(sanitizeUser),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Lists active users for assignment dropdowns (Leads, Customers, Quotations, Follow-ups).
 */
const listAssignableEmployees = async () => {
  return cacheService.getOrSet('users:assignable', CACHE_TTL_MS, () =>
    User.find({ isActive: true }).select('_id name email designation role').sort({ name: 1 }).lean()
  );
};

/**
 * Fetches a single user account by ID.
 */
const getUserById = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User account not found');
  }
  return sanitizeUser(user);
};

/**
 * Creates a new Administrator or Employee user with configured permissions.
 */
const createUser = async ({ payload, actor, reqMeta }) => {
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const isAdmin = payload.role === USER_ROLES.ADMIN;
  const permissions = buildPermissions(payload.permissions, isAdmin);

  const user = await User.create({
    name: payload.name,
    email: payload.email,
    phone: payload.phone || '',
    designation: payload.designation || (isAdmin ? 'Administrator' : 'Sales Executive'),
    password: payload.password,
    role: payload.role || USER_ROLES.EMPLOYEE,
    permissions,
    isActive: payload.isActive ?? true,
    createdBy: actor._id,
  });

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.USER,
    action: ACTIVITY_ACTIONS.CREATE,
    entityId: user._id,
    entityRef: user.email,
    description: `Created ${user.role} account for ${user.name}`,
    metadata: { role: user.role, isActive: user.isActive },
    reqMeta,
  });

  cacheService.del('users:assignable');
  cacheService.bumpNamespace('dashboard');

  return sanitizeUser(user);
};

/**
 * Updates an existing user's profile, role, permissions, or admin-reset password.
 */
const updateUser = async ({ userId, payload, actor, reqMeta }) => {
  const user = await User.findById(userId).select(
    '+password +refreshTokenHash +refreshTokenHashes'
  );
  if (!user) {
    throw ApiError.notFound('User account not found');
  }

  const isSelf = String(actor._id) === String(user._id);

  if (payload.email && payload.email.toLowerCase() !== user.email) {
    const duplicate = await User.findOne({
      email: payload.email.toLowerCase(),
      _id: { $ne: user._id },
    });
    if (duplicate) {
      throw ApiError.conflict('An account with this email already exists', 'EMAIL_EXISTS');
    }
    user.email = payload.email;
  }

  if (payload.role && payload.role !== user.role) {
    if (isSelf) {
      throw ApiError.badRequest('You cannot change your own role', [], 'SELF_ROLE_CHANGE_BLOCKED');
    }
    if (user.role === USER_ROLES.ADMIN && payload.role !== USER_ROLES.ADMIN) {
      await ensureRemainingActiveAdmin(user);
    }
    user.role = payload.role;
  }

  if (typeof payload.isActive === 'boolean' && payload.isActive !== user.isActive) {
    if (isSelf && !payload.isActive) {
      throw ApiError.badRequest(
        'You cannot deactivate your own account',
        [],
        'SELF_DEACTIVATE_BLOCKED'
      );
    }
    if (!payload.isActive) {
      await ensureRemainingActiveAdmin(user);
      user.refreshTokenHash = null;
      user.refreshTokenHashes = [];
    }
    user.isActive = payload.isActive;
  }

  if (payload.name !== undefined) user.name = payload.name;
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.designation !== undefined) user.designation = payload.designation;

  if (payload.permissions !== undefined || payload.role !== undefined) {
    const targetIsAdmin = user.role === USER_ROLES.ADMIN;
    user.permissions = buildPermissions(
      payload.permissions || user.permissions?.toObject?.() || user.permissions,
      targetIsAdmin
    );
  }

  if (payload.resetPassword) {
    user.password = payload.resetPassword;
    user.refreshTokenHash = null;
    user.refreshTokenHashes = [];
  }

  await user.save();
  cacheService.del('users:assignable');
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.USER,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: user._id,
    entityRef: user.email,
    description: `Updated user account for ${user.name}`,
    metadata: {
      updatedFields: Object.keys(payload).filter((key) => key !== 'resetPassword'),
      passwordReset: Boolean(payload.resetPassword),
    },
    reqMeta,
  });

  return sanitizeUser(user);
};

/**
 * Updates granular module/action permissions for an Employee account.
 */
const updateUserPermissions = async ({ userId, permissions, actor, reqMeta }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User account not found');
  }

  if (user.role === USER_ROLES.ADMIN) {
    throw ApiError.badRequest(
      'Administrator accounts always retain full permissions',
      [],
      'ADMIN_PERMISSIONS_IMMUTABLE'
    );
  }

  const currentPermissions = user.permissions?.toObject ? user.permissions.toObject() : {};
  const mergedInput = {};

  for (const mod of Object.keys(currentPermissions)) {
    mergedInput[mod] = {
      ...currentPermissions[mod],
      ...(permissions[mod] || {}),
    };
  }

  user.permissions = buildPermissions(mergedInput, false);
  await user.save();
  cacheService.del('users:assignable');
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.USER,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: user._id,
    entityRef: user.email,
    description: `Updated access permissions for ${user.name}`,
    metadata: { permissions: user.permissions },
    reqMeta,
  });

  return sanitizeUser(user);
};

/**
 * Activates or deactivates a user account while preserving historical references.
 */
const toggleUserStatus = async ({ userId, isActive, actor, reqMeta }) => {
  const user = await User.findById(userId).select('+refreshTokenHash +refreshTokenHashes');
  if (!user) {
    throw ApiError.notFound('User account not found');
  }

  if (String(actor._id) === String(user._id) && !isActive) {
    throw ApiError.badRequest(
      'You cannot deactivate your own account',
      [],
      'SELF_DEACTIVATE_BLOCKED'
    );
  }

  if (!isActive) {
    await ensureRemainingActiveAdmin(user);
    user.refreshTokenHash = null;
    user.refreshTokenHashes = [];
  }

  user.isActive = isActive;
  await user.save();
  cacheService.del('users:assignable');
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.USER,
    action: isActive ? ACTIVITY_ACTIONS.ACTIVATE : ACTIVITY_ACTIONS.DEACTIVATE,
    entityId: user._id,
    entityRef: user.email,
    description: `${isActive ? 'Activated' : 'Deactivated'} account for ${user.name}`,
    reqMeta,
  });

  return sanitizeUser(user);
};

/**
 * Validates that a referenced assignee/employee exists and is currently active.
 */
const resolveActiveAssignee = async (requestedUserId, fallbackUser) => {
  if (!requestedUserId) {
    return fallbackUser._id;
  }

  const targetUser = await User.findById(requestedUserId).select('_id isActive name');
  if (!targetUser) {
    throw ApiError.notFound('Assigned employee not found', 'ASSIGNEE_NOT_FOUND');
  }
  if (!targetUser.isActive) {
    throw ApiError.badRequest(
      'Cannot assign records to a deactivated employee account',
      [],
      'ASSIGNEE_INACTIVE'
    );
  }
  return targetUser._id;
};

module.exports = {
  listUsers,
  listAssignableEmployees,
  getUserById,
  createUser,
  updateUser,
  updateUserPermissions,
  toggleUserStatus,
  resolveActiveAssignee,
};

