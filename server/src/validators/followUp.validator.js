const Joi = require('joi');
const {
  FOLLOW_UP_STATUS_LIST,
  FOLLOW_UP_PRIORITY_LIST,
  FOLLOW_UP_PRIORITIES,
  QUOTATION_STATUS_LIST,
  LEAD_CATEGORY_LIST,
} = require('../config/constants');
const {
  objectIdSchema,
  createIdParamSchema,
  paginationQueryFields,
  dateRangeQueryFields,
} = require('./common.validator');

const followUpIdParamSchema = createIdParamSchema('id', 'follow-up ID');
const quotationFollowUpParamSchema = createIdParamSchema('quotationId', 'quotation ID');

const listFollowUpsSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    ...dateRangeQueryFields,
    status: Joi.string().valid(...FOLLOW_UP_STATUS_LIST, ''),
    isOverdue: Joi.boolean(),
    priority: Joi.string().valid(...FOLLOW_UP_PRIORITY_LIST, ''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(''),
    customerId: objectIdSchema('customer ID').allow(''),
    quotationId: objectIdSchema('quotation ID').allow(''),
    leadId: objectIdSchema('lead ID').allow(''),
    followUpType: Joi.string().valid('Quotation', 'General', ''),
    bucket: Joi.string().valid('today', 'upcoming', 'pending', 'overdue', 'completed', ''),
    sortBy: Joi.string().valid('scheduledDate', 'createdAt', 'completedAt', 'priority'),
  }),
};

const scheduleFollowUpSchema = {
  body: Joi.object({
    customerId: objectIdSchema('customer ID').required(),
    quotationId: objectIdSchema('quotation ID').allow(null, '').optional(),
    followUpType: Joi.string().valid('Quotation', 'General').optional(),
    leadId: objectIdSchema('lead ID').allow(null, ''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(null, ''),
    scheduledDate: Joi.date().iso().required(),
    purpose: Joi.string().trim().min(2).max(300).required(),
    notes: Joi.string().trim().max(2000).allow(''),
    priority: Joi.string()
      .valid(...FOLLOW_UP_PRIORITY_LIST)
      .default(FOLLOW_UP_PRIORITIES.MEDIUM),
  }),
};

const recordFollowUpActivitySchema = {
  params: followUpIdParamSchema.params,
  body: Joi.object({
    followUpDate: Joi.date().iso().optional(),
    communicationNotes: Joi.string().trim().min(2).max(3000).required(),
    customerResponse: Joi.string().trim().min(1).max(2000).required(),
    discussionDetails: Joi.string().trim().max(3000).allow(''),
    currentQuotationStatus: Joi.string().valid(...QUOTATION_STATUS_LIST).optional(),
    quotationStatusRemarks: Joi.string().trim().max(500).allow(''),
    followUpStatus: Joi.string().valid(...FOLLOW_UP_STATUS_LIST).optional(),
    nextFollowUpDate: Joi.date().iso().allow(null).optional(),
    nextFollowUpPurpose: Joi.string().trim().max(300).allow(''),
    nextFollowUpPriority: Joi.string().valid(...FOLLOW_UP_PRIORITY_LIST).optional(),
    leadCategory: Joi.string().valid(...LEAD_CATEGORY_LIST).optional(),
    leadCategoryReason: Joi.string().trim().max(500).allow(''),
    additionalRemarks: Joi.string().trim().max(2000).allow(''),
  }),
};

const rescheduleFollowUpSchema = {
  params: followUpIdParamSchema.params,
  body: Joi.object({
    newDate: Joi.date().iso().required(),
    reason: Joi.string().trim().max(500).allow(''),
  }),
};

module.exports = {
  followUpIdParamSchema,
  quotationFollowUpParamSchema,
  listFollowUpsSchema,
  scheduleFollowUpSchema,
  recordFollowUpActivitySchema,
  rescheduleFollowUpSchema,
};

