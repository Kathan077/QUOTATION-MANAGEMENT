const Joi = require('joi');
const {
  objectIdSchema,
  createIdParamSchema,
  paginationQueryFields,
} = require('./common.validator');

const productIdParamSchema = createIdParamSchema('id', 'product ID');

const productImageParamSchema = {
  params: Joi.object({
    id: objectIdSchema('product ID').required(),
    imageId: objectIdSchema('image ID').required(),
  }),
};

const technicalSpecSchema = Joi.object({
  label: Joi.string().trim().min(1).max(120).required(),
  value: Joi.string().trim().min(1).max(500).required(),
  unit: Joi.string().trim().max(40).allow(''),
});

const listProductsSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    category: Joi.string().trim().allow(''),
    isActive: Joi.boolean(),
    sortBy: Joi.string().valid('productName', 'productCode', 'unitPrice', 'category', 'createdAt'),
  }),
};

const createProductSchema = {
  body: Joi.object({
    productName: Joi.string().trim().min(2).max(200).required(),
    productCode: Joi.string().trim().uppercase().min(1).max(60).optional().allow(''),
    hsnCode: Joi.string().trim().max(20).allow(''),
    category: Joi.string().trim().max(100).default('General'),
    description: Joi.string().trim().max(4000).allow(''),
    technicalSpecs: Joi.array().items(technicalSpecSchema).default([]),
    unitPrice: Joi.number().min(0).required(),
    unit: Joi.string().trim().max(30).default('Nos'),
    gstRate: Joi.number().min(0).max(100).default(18),
    additionalInfo: Joi.string().trim().max(2000).allow(''),
    isActive: Joi.boolean().default(true),
  }),
};

const updateProductSchema = {
  params: productIdParamSchema.params,
  body: Joi.object({
    productName: Joi.string().trim().min(2).max(200),
    productCode: Joi.string().trim().uppercase().min(1).max(60),
    hsnCode: Joi.string().trim().max(20).allow(''),
    category: Joi.string().trim().max(100),
    description: Joi.string().trim().max(4000).allow(''),
    technicalSpecs: Joi.array().items(technicalSpecSchema),
    unitPrice: Joi.number().min(0),
    unit: Joi.string().trim().max(30),
    gstRate: Joi.number().min(0).max(100),
    additionalInfo: Joi.string().trim().max(2000).allow(''),
    isActive: Joi.boolean(),
  }).min(1),
};

const updateProductStatusSchema = {
  params: productIdParamSchema.params,
  body: Joi.object({
    isActive: Joi.boolean().required(),
  }),
};

module.exports = {
  productIdParamSchema,
  productImageParamSchema,
  listProductsSchema,
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
};

