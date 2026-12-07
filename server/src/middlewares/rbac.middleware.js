const ApiError = require('../utils/ApiError');

/**
 * Restricts route access to users having one of the specified roles.
 */
const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      ApiError.forbidden('You do not have the required role to access this resource')
    );
  }

  return next();
};

/**
 * Restricts route access based on granular module and action permissions.
 */
const requirePermission = (moduleName, actionName) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  if (!req.user.hasPermission(moduleName, actionName)) {
    return next(
      ApiError.forbidden(
        `Access denied: missing '${moduleName}.${actionName}' permission`
      )
    );
  }

  return next();
};

/**
 * Allows access if the user holds at least one of the specified [module, action] permissions.
 */
const requireAnyPermission = (permissionPairs = []) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  const allowed = permissionPairs.some(([mod, action]) => req.user.hasPermission(mod, action));
  if (!allowed) {
    return next(ApiError.forbidden('Access denied: insufficient permissions'));
  }

  return next();
};

module.exports = {
  requireRole,
  requirePermission,
  requireAnyPermission,
};

