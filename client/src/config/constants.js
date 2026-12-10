export const LEAD_CATEGORIES = ['New', 'Hot', 'Warm', 'Cold', 'Converted', 'Lost'];

export const QUOTATION_STATUSES = [
  'Draft',
  'Sent',
  'Follow-up Pending',
  'Under Negotiation',
  'Revised',
  'Won',
  'Lost',
  'On Hold',
  'Expired',
];

export const FOLLOW_UP_OUTCOME_STATUSES = [
  'Pending',
  'Need to Send Quotation',
  'Quotation Sent',
  'Negotiation',
  'On Hold',
  'Won',
  'Lost',
  'Completed',
];

export const STATUS_TONE = {
  Draft: 'neutral',
  Sent: 'info',
  'Follow-up Pending': 'warning',
  'Under Negotiation': 'warning',
  Revised: 'neutral',
  Won: 'success',
  Lost: 'danger',
  'On Hold': 'warning',
  Expired: 'danger',
  New: 'info',
  Hot: 'danger',
  Warm: 'warning',
  Cold: 'neutral',
  Converted: 'success',
  Pending: 'warning',
  'Need to Send Quotation': 'info',
  'Quotation Sent': 'success',
  Negotiation: 'warning',
  Completed: 'success',
  Overdue: 'danger',
  Rescheduled: 'info',
  Active: 'success',
  Inactive: 'neutral',
};

export const DEFAULT_PAGE_LIMIT = 20;
