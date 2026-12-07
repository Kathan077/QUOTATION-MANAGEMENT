const PERMISSION_MODULES = Object.freeze({
  CUSTOMERS: 'customers',
  LEADS: 'leads',
  PRODUCTS: 'products',
  QUOTATIONS: 'quotations',
  FOLLOW_UPS: 'followUps',
  REPORTS: 'reports',
  USERS: 'users',
  SETTINGS: 'settings',
  ACTIVITY_LOGS: 'activityLogs',
});

const FULL_ADMIN_PERMISSIONS = Object.freeze({
  customers: { view: true, viewAll: true, create: true, edit: true },
  leads: { view: true, viewAll: true, create: true, edit: true, assign: true, convert: true },
  products: { view: true, create: true, edit: true },
  quotations: {
    view: true,
    viewAll: true,
    create: true,
    edit: true,
    revise: true,
    changeStatus: true,
    downloadPdf: true,
  },
  followUps: {
    view: true,
    viewAll: true,
    create: true,
    recordOutcome: true,
    reschedule: true,
  },
  reports: { view: true, viewAll: true },
  users: { manage: true },
  settings: { manage: true },
  activityLogs: { view: true },
});

const DEFAULT_EMPLOYEE_PERMISSIONS = Object.freeze({
  customers: { view: true, viewAll: false, create: true, edit: true },
  leads: { view: true, viewAll: false, create: true, edit: true, assign: false, convert: true },
  products: { view: true, create: false, edit: false },
  quotations: {
    view: true,
    viewAll: false,
    create: true,
    edit: true,
    revise: true,
    changeStatus: true,
    downloadPdf: true,
  },
  followUps: {
    view: true,
    viewAll: false,
    create: true,
    recordOutcome: true,
    reschedule: true,
  },
  reports: { view: true, viewAll: false },
  users: { manage: false },
  settings: { manage: false },
  activityLogs: { view: false },
});

/**
 * Merges a partial permission payload with safe defaults for employee accounts.
 */
const buildPermissions = (overrides = {}, isAdmin = false) => {
  const base = isAdmin ? FULL_ADMIN_PERMISSIONS : DEFAULT_EMPLOYEE_PERMISSIONS;
  const merged = {};

  for (const mod of Object.keys(base)) {
    merged[mod] = { ...base[mod] };
    if (overrides && typeof overrides[mod] === 'object' && overrides[mod] !== null) {
      for (const action of Object.keys(base[mod])) {
        if (typeof overrides[mod][action] === 'boolean') {
          merged[mod][action] = isAdmin ? true : overrides[mod][action];
        }
      }
    }
  }

  return merged;
};

module.exports = {
  PERMISSION_MODULES,
  FULL_ADMIN_PERMISSIONS,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  buildPermissions,
};

