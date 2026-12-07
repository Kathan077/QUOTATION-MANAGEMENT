const { USER_ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');

/**
 * Returns true if the user can access all records within a module (Admin or viewAll permission).
 */
const hasFullModuleAccess = (user, moduleName) => {
  if (!user) return false;
  if (user.role === USER_ROLES.ADMIN) return true;
  return user.hasPermission(moduleName, 'viewAll');
};

/**
 * Merges ownership filtering into a Mongoose query filter when the user lacks viewAll access.
 * Uses $and so existing $or search clauses in baseFilter are never overwritten.
 */
const buildScopedFilter = (
  user,
  moduleName,
  baseFilter = {},
  ownerFields = ['assignedTo']
) => {
  if (hasFullModuleAccess(user, moduleName)) {
    return { ...baseFilter };
  }

  const ownershipConditions = ownerFields.map((field) => ({ [field]: user._id }));
  const scopeClause =
    ownershipConditions.length === 1 ? ownershipConditions[0] : { $or: ownershipConditions };

  if (Object.keys(baseFilter).length === 0) {
    return scopeClause;
  }

  return {
    $and: [baseFilter, scopeClause],
  };
};

/**
 * Verifies record-level ownership for detail/update endpoints when the user lacks viewAll access.
 */
const assertRecordAccess = (
  user,
  moduleName,
  record,
  ownerFields = ['assignedTo', 'createdBy']
) => {
  if (!record) {
    throw ApiError.notFound('Requested record was not found');
  }

  if (hasFullModuleAccess(user, moduleName)) {
    return true;
  }

  const userIdStr = String(user._id);
  const isOwner = ownerFields.some((field) => {
    const val = record[field];
    if (!val) return false;
    const targetId = val._id ? String(val._id) : String(val);
    return targetId === userIdStr;
  });

  if (!isOwner) {
    throw ApiError.forbidden('You do not have access to this record');
  }

  return true;
};

/**
 * Safely combines two or more MongoDB query filters using $and without clobbering existing $or clauses.
 */
const mergeFilters = (...filters) => {
  const nonEmpty = filters.filter((f) => f && Object.keys(f).length > 0);
  if (nonEmpty.length === 0) return {};
  if (nonEmpty.length === 1) return { ...nonEmpty[0] };
  return { $and: nonEmpty };
};

module.exports = {
  hasFullModuleAccess,
  buildScopedFilter,
  assertRecordAccess,
  mergeFilters,
};

