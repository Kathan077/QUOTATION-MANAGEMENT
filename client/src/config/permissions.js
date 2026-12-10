export const PERMISSIONS = {
  CUSTOMERS: {
    VIEW: ['customers', 'view'],
    VIEW_ALL: ['customers', 'viewAll'],
    CREATE: ['customers', 'create'],
    EDIT: ['customers', 'edit'],
  },
  LEADS: {
    VIEW: ['leads', 'view'],
    VIEW_ALL: ['leads', 'viewAll'],
    CREATE: ['leads', 'create'],
    EDIT: ['leads', 'edit'],
    ASSIGN: ['leads', 'assign'],
    CONVERT: ['leads', 'convert'],
  },
  PRODUCTS: {
    VIEW: ['products', 'view'],
    CREATE: ['products', 'create'],
    EDIT: ['products', 'edit'],
  },
  QUOTATIONS: {
    VIEW: ['quotations', 'view'],
    VIEW_ALL: ['quotations', 'viewAll'],
    CREATE: ['quotations', 'create'],
    EDIT: ['quotations', 'edit'],
    REVISE: ['quotations', 'revise'],
    CHANGE_STATUS: ['quotations', 'changeStatus'],
    DOWNLOAD_PDF: ['quotations', 'downloadPdf'],
  },
  FOLLOW_UPS: {
    VIEW: ['followUps', 'view'],
    VIEW_ALL: ['followUps', 'viewAll'],
    CREATE: ['followUps', 'create'],
    RECORD_OUTCOME: ['followUps', 'recordOutcome'],
    RESCHEDULE: ['followUps', 'reschedule'],
  },
  REPORTS: {
    VIEW: ['reports', 'view'],
    VIEW_ALL: ['reports', 'viewAll'],
  },
  USERS: {
    MANAGE: ['users', 'manage'],
  },
  SETTINGS: {
    MANAGE: ['settings', 'manage'],
  },
  ACTIVITY_LOGS: {
    VIEW: ['activityLogs', 'view'],
  },
};
