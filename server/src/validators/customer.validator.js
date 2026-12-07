const Joi = require('joi');
const {
  objectIdSchema,
  createIdParamSchema,
  paginationQueryFields,
} = require('./common.validator');

const customerIdParamSchema = createIdParamSchema('id', 'customer ID');

const listCustomersSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    assignedTo: objectIdSchema('assignedTo user ID').allow(''),
    isActive: Joi.boolean(),
    city: Joi.string().trim().allow(''),
    state: Joi.string().trim().allow(''),
    sortBy: Joi.string().valid('companyName', 'contactPersonName', 'createdAt', 'updatedAt'),
  }),
};

const addressSchema = Joi.object({
  line1: Joi.string().trim().max(200).allow(''),
  line2: Joi.string().trim().max(200).allow(''),
  city: Joi.string().trim().max(100).allow(''),
  state: Joi.string().trim().max(100).allow(''),
  stateCode: Joi.string().trim().max(10).allow(''),
  pincode: Joi.string().trim().max(15).allow(''),
  country: Joi.string().trim().max(100).allow(''),
});

const businessDetailsSchema = Joi.object({
  gstin: Joi.string().trim().uppercase().max(20).allow(''),
  pan: Joi.string().trim().uppercase().max(15).allow(''),
  industry: Joi.string().trim().max(120).allow(''),
  businessType: Joi.string().trim().max(120).allow(''),
  website: Joi.string().trim().max(200).allow(''),
});

const createCustomerSchema = {
  body: Joi.object({
    companyName: Joi.string().trim().min(2).max(160).required(),
    contactPersonName: Joi.string().trim().min(2).max(100).required(),
    mobile: Joi.string().trim().min(6).max(20).required(),
    alternateMobile: Joi.string().trim().max(20).allow(''),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().allow(''),
    address: addressSchema.optional(),
    businessDetails: businessDetailsSchema.optional(),
    additionalInfo: Joi.string().trim().max(2000).allow(''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(null, ''),
    allowDuplicate: Joi.boolean().optional(),
  }),
};

const updateCustomerSchema = {
  params: customerIdParamSchema.params,
  body: Joi.object({
    companyName: Joi.string().trim().min(2).max(160),
    contactPersonName: Joi.string().trim().min(2).max(100),
    mobile: Joi.string().trim().min(6).max(20),
    alternateMobile: Joi.string().trim().max(20).allow(''),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().allow(''),
    address: addressSchema,
    businessDetails: businessDetailsSchema,
    additionalInfo: Joi.string().trim().max(2000).allow(''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(null, ''),
  }).min(1),
};

const updateCustomerStatusSchema = {
  params: customerIdParamSchema.params,
  body: Joi.object({
    isActive: Joi.boolean().required(),
  }),
};

module.exports = {
  customerIdParamSchema,
  listCustomersSchema,
  createCustomerSchema,
  updateCustomerSchema,
  updateCustomerStatusSchema,
};

