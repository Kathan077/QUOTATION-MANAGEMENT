const Joi = require('joi');
const { LEAD_CATEGORY_LIST, LEAD_CATEGORIES } = require('../config/constants');
const {
  objectIdSchema,
  createIdParamSchema,
  paginationQueryFields,
} = require('./common.validator');

const leadIdParamSchema = createIdParamSchema('id', 'lead ID');

const listLeadsSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    category: Joi.string().valid(...LEAD_CATEGORY_LIST, ''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(''),
    source: Joi.string().trim().allow(''),
    isArchived: Joi.boolean(),
    sortBy: Joi.string().valid(
      'companyName',
      'category',
      'estimatedValue',
      'lastFollowUpAt',
      'createdAt',
      'updatedAt'
    ),
  }),
};

const leadAddressSchema = Joi.object({
  line1: Joi.string().trim().max(200).allow(''),
  city: Joi.string().trim().max(100).allow(''),
  state: Joi.string().trim().max(100).allow(''),
  pincode: Joi.string().trim().max(15).allow(''),
  country: Joi.string().trim().max(100).allow(''),
});

const createLeadSchema = {
  body: Joi.object({
    companyName: Joi.string().trim().min(2).max(160).required(),
    contactPersonName: Joi.string().trim().min(2).max(100).required(),
    mobile: Joi.string().trim().min(6).max(20).required(),
    alternateMobile: Joi.string().trim().max(20).allow(''),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().allow(''),
    address: leadAddressSchema.optional(),
    source: Joi.string().trim().max(100).allow(''),
    requirementSummary: Joi.string().trim().max(3000).allow(''),
    estimatedValue: Joi.number().min(0).default(0),
    category: Joi.string()
      .valid(...LEAD_CATEGORY_LIST)
      .default(LEAD_CATEGORIES.NEW),
    assignedTo: objectIdSchema('assignedTo user ID').allow(null, ''),
    notes: Joi.string().trim().max(3000).allow(''),
    allowDuplicate: Joi.boolean().optional(),
  }),
};

const updateLeadSchema = {
  params: leadIdParamSchema.params,
  body: Joi.object({
    companyName: Joi.string().trim().min(2).max(160),
    contactPersonName: Joi.string().trim().min(2).max(100),
    mobile: Joi.string().trim().min(6).max(20),
    alternateMobile: Joi.string().trim().max(20).allow(''),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().allow(''),
    address: leadAddressSchema,
    source: Joi.string().trim().max(100).allow(''),
    requirementSummary: Joi.string().trim().max(3000).allow(''),
    estimatedValue: Joi.number().min(0),
    category: Joi.string().valid(...LEAD_CATEGORY_LIST),
    categoryChangeReason: Joi.string().trim().max(500).allow(''),
    notes: Joi.string().trim().max(3000).allow(''),
    isArchived: Joi.boolean(),
  }).min(1),
};

const assignLeadSchema = {
  params: leadIdParamSchema.params,
  body: Joi.object({
    assignedTo: objectIdSchema('assignee user ID').required(),
  }),
};

const updateLeadCategorySchema = {
  params: leadIdParamSchema.params,
  body: Joi.object({
    category: Joi.string()
      .valid(...LEAD_CATEGORY_LIST)
      .required(),
    reason: Joi.string().trim().max(500).allow(''),
  }),
};

const convertLeadSchema = {
  params: leadIdParamSchema.params,
  body: Joi.object({
    address: Joi.object({
      line1: Joi.string().trim().max(200).allow(''),
      line2: Joi.string().trim().max(200).allow(''),
      city: Joi.string().trim().max(100).allow(''),
      state: Joi.string().trim().max(100).allow(''),
      stateCode: Joi.string().trim().max(10).allow(''),
      pincode: Joi.string().trim().max(15).allow(''),
      country: Joi.string().trim().max(100).allow(''),
    }).optional(),
    businessDetails: Joi.object({
      gstin: Joi.string().trim().uppercase().max(20).allow(''),
      pan: Joi.string().trim().uppercase().max(15).allow(''),
      industry: Joi.string().trim().max(120).allow(''),
      businessType: Joi.string().trim().max(120).allow(''),
      website: Joi.string().trim().max(200).allow(''),
    }).optional(),
    additionalInfo: Joi.string().trim().max(2000).allow(''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(null, ''),
  }),
};

module.exports = {
  leadIdParamSchema,
  listLeadsSchema,
  createLeadSchema,
  updateLeadSchema,
  assignLeadSchema,
  updateLeadCategorySchema,
  convertLeadSchema,
};

