const Joi = require('joi');
const { TAX_TYPE_LIST } = require('../config/constants');

const updateCompanySettingsSchema = {
  body: Joi.object({
    companyName: Joi.string().trim().min(2).max(160),
    tagline: Joi.string().trim().max(200).allow(''),
    contactPerson: Joi.string().trim().max(100).allow(''),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().allow(''),
    phone: Joi.string().trim().max(20).allow(''),
    alternatePhone: Joi.string().trim().max(20).allow(''),
    website: Joi.string().trim().max(200).allow(''),
    gstin: Joi.string().trim().uppercase().max(20).allow(''),
    pan: Joi.string().trim().uppercase().max(15).allow(''),
    address: Joi.object({
      line1: Joi.string().trim().max(200).allow(''),
      line2: Joi.string().trim().max(200).allow(''),
      city: Joi.string().trim().max(100).allow(''),
      state: Joi.string().trim().max(100).allow(''),
      stateCode: Joi.string().trim().max(10).allow(''),
      pincode: Joi.string().trim().max(15).allow(''),
      country: Joi.string().trim().max(100).allow(''),
    }),
    bankDetails: Joi.object({
      bankName: Joi.string().trim().max(150).allow(''),
      accountName: Joi.string().trim().max(150).allow(''),
      accountNumber: Joi.string().trim().max(50).allow(''),
      ifscCode: Joi.string().trim().uppercase().max(20).allow(''),
      branch: Joi.string().trim().max(150).allow(''),
    }),
    quotationConfig: Joi.object({
      prefix: Joi.string().trim().uppercase().min(2).max(20),
      separator: Joi.string().trim().valid('/', '-', '_'),
      includeFinancialYear: Joi.boolean(),
      paddingDigits: Joi.number().integer().min(3).max(8),
      defaultValidityDays: Joi.number().integer().min(1).max(365),
      defaultGstRate: Joi.number().min(0).max(100),
      defaultTaxType: Joi.string().valid(...TAX_TYPE_LIST),
      currencySymbol: Joi.string().trim().max(10),
      currencyCode: Joi.string().trim().uppercase().max(10),
      defaultPaymentTerms: Joi.string().trim().max(1000).allow(''),
      defaultDeliveryTerms: Joi.string().trim().max(1000).allow(''),
      defaultTermsAndConditions: Joi.string().trim().max(5000).allow(''),
      footerNote: Joi.string().trim().max(500).allow(''),
    }),
  }).min(1),
};

module.exports = {
  updateCompanySettingsSchema,
};
