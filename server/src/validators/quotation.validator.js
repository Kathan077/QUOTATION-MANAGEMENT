const Joi = require('joi');
const {
  QUOTATION_STATUSES,
  QUOTATION_STATUS_LIST,
  DISCOUNT_TYPES,
  DISCOUNT_TYPE_LIST,
  TAX_TYPES,
  TAX_TYPE_LIST,
} = require('../config/constants');
const {
  OBJECT_ID_PATTERN,
  objectIdSchema,
  createIdParamSchema,
  paginationQueryFields,
  dateRangeQueryFields,
} = require('./common.validator');

const quotationIdParamSchema = createIdParamSchema('id', 'quotation ID');

const listQuotationsSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    ...dateRangeQueryFields,
    status: Joi.string().valid(...QUOTATION_STATUS_LIST, ''),
    customerId: objectIdSchema('customer ID').allow(''),
    leadId: objectIdSchema('lead ID').allow(''),
    assignedTo: objectIdSchema('assignedTo user ID').allow(''),
    latestOnly: Joi.boolean(),
    sortBy: Joi.string().valid('quotationDate', 'validityDate', 'grandTotal', 'createdAt', 'quotationNumber'),
  }),
};

const techSpecItemSchema = Joi.object({
  label: Joi.string().trim().min(1).max(120).required(),
  value: Joi.string().trim().min(1).max(500).required(),
  unit: Joi.string().trim().max(40).allow(''),
});

const quotationLineItemSchema = Joi.object({
  productId: objectIdSchema('product ID').allow(null, ''),
  productName: Joi.string().trim().min(1).max(200).when('productId', {
    is: Joi.string().pattern(OBJECT_ID_PATTERN),
    then: Joi.optional(),
    otherwise: Joi.required(),
  }),
  productCode: Joi.string().trim().max(60).allow(''),
  make: Joi.string().trim().max(120).allow(''),
  hsnCode: Joi.string().trim().max(20).allow(''),
  description: Joi.string().trim().max(4000).allow(''),
  includeImage: Joi.boolean().default(false),
  imageUrl: Joi.string().trim().max(500).allow(''),
  technicalSpecs: Joi.array().items(techSpecItemSchema).optional(),
  quantity: Joi.number().greater(0).required(),
  unit: Joi.string().trim().max(30).optional(),
  unitPrice: Joi.number().min(0).optional(),
  discountType: Joi.string()
    .valid(...DISCOUNT_TYPE_LIST)
    .default(DISCOUNT_TYPES.NONE),
  discountValue: Joi.number().min(0).default(0),
  gstRate: Joi.number().min(0).max(100).optional(),
});

const additionalChargeSchema = Joi.object({
  label: Joi.string().trim().min(1).max(120).required(),
  amount: Joi.number().min(0).required(),
  gstRate: Joi.number().min(0).max(100).default(0),
});

const quotationBodyFields = {
  leadId: objectIdSchema('lead ID').allow(null, ''),
  subject: Joi.string().trim().max(300).allow(''),
  quotationDate: Joi.date().iso().optional(),
  validityDate: Joi.date()
    .iso()
    .when('quotationDate', {
      is: Joi.exist(),
      then: Joi.date().iso().min(Joi.ref('quotationDate')).messages({
        'date.min': 'validityDate must be on or after quotationDate',
      }),
    })
    .optional(),
  taxType: Joi.string().valid(...TAX_TYPE_LIST).default(TAX_TYPES.CGST_SGST),
  items: Joi.array().items(quotationLineItemSchema).min(1).required(),
  overallDiscountType: Joi.string()
    .valid(...DISCOUNT_TYPE_LIST)
    .default(DISCOUNT_TYPES.NONE),
  overallDiscountValue: Joi.number().min(0).default(0),
  additionalCharges: Joi.array().items(additionalChargeSchema).default([]),
  roundToNearestRupee: Joi.boolean().default(false),
  paymentTerms: Joi.string().trim().max(2000).allow(''),
  deliveryTerms: Joi.string().trim().max(2000).allow(''),
  termsAndConditions: Joi.string().trim().max(8000).allow(''),
  internalNotes: Joi.string().trim().max(2000).allow(''),
  assignedTo: objectIdSchema('assignedTo user ID').allow(null, ''),
};

const createQuotationSchema = {
  body: Joi.object({
    customerId: objectIdSchema('customer ID').required(),
    ...quotationBodyFields,
    status: Joi.string()
      .valid(QUOTATION_STATUSES.DRAFT, QUOTATION_STATUSES.SENT)
      .default(QUOTATION_STATUSES.DRAFT),
  }),
};

const updateQuotationSchema = {
  params: quotationIdParamSchema.params,
  body: Joi.object({
    customerId: objectIdSchema('customer ID').optional(),
    ...quotationBodyFields,
    items: Joi.array().items(quotationLineItemSchema).min(1).optional(),
  }).min(1),
};

const reviseQuotationSchema = {
  params: quotationIdParamSchema.params,
  body: Joi.object({
    ...quotationBodyFields,
    revisionNotes: Joi.string().trim().max(1000).allow(''),
    status: Joi.string()
      .valid(QUOTATION_STATUSES.DRAFT, QUOTATION_STATUSES.SENT)
      .default(QUOTATION_STATUSES.DRAFT),
  }),
};

const updateQuotationStatusSchema = {
  params: quotationIdParamSchema.params,
  body: Joi.object({
    status: Joi.string()
      .valid(...QUOTATION_STATUS_LIST)
      .required(),
    remarks: Joi.string().trim().max(1000).allow(''),
  }),
};

module.exports = {
  quotationIdParamSchema,
  listQuotationsSchema,
  createQuotationSchema,
  updateQuotationSchema,
  reviseQuotationSchema,
  updateQuotationStatusSchema,
};

