const mongoose = require('mongoose');
const { TAX_TYPES, TAX_TYPE_LIST } = require('../config/constants');

const companySettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'DEFAULT',
      unique: true,
      immutable: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
    },
    tagline: {
      type: String,
      trim: true,
      default: '',
    },
    logoUrl: {
      type: String,
      default: '',
    },
    contactPerson: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    alternatePhone: {
      type: String,
      trim: true,
      default: '',
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    pan: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    address: {
      line1: { type: String, trim: true, default: '' },
      line2: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      stateCode: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      country: { type: String, trim: true, default: 'India' },
    },
    bankDetails: {
      bankName: { type: String, trim: true, default: '' },
      accountName: { type: String, trim: true, default: '' },
      accountNumber: { type: String, trim: true, default: '' },
      ifscCode: { type: String, trim: true, uppercase: true, default: '' },
      branch: { type: String, trim: true, default: '' },
    },
    quotationConfig: {
      prefix: { type: String, trim: true, uppercase: true, default: 'MTE/QTN' },
      separator: { type: String, trim: true, default: '/' },
      includeFinancialYear: { type: Boolean, default: true },
      paddingDigits: { type: Number, default: 4, min: 3, max: 8 },
      defaultValidityDays: { type: Number, default: 30, min: 1, max: 365 },
      defaultGstRate: { type: Number, default: 18, min: 0, max: 100 },
      defaultTaxType: {
        type: String,
        enum: TAX_TYPE_LIST,
        default: TAX_TYPES.CGST_SGST,
      },
      currencySymbol: { type: String, trim: true, default: '₹' },
      currencyCode: { type: String, trim: true, uppercase: true, default: 'INR' },
      defaultPaymentTerms: {
        type: String,
        trim: true,
        default: '50% advance with Purchase Order, balance 50% prior to dispatch.',
      },
      defaultDeliveryTerms: {
        type: String,
        trim: true,
        default: 'Ex-Works / Within 2-4 weeks from confirmation of order and advance.',
      },
      defaultTermsAndConditions: {
        type: String,
        trim: true,
        default:
          '1. Prices are quoted in INR and GST will be charged as applicable.\n2. Freight, packing & forwarding charges extra unless specified.\n3. Order once placed cannot be cancelled.',
      },
      footerNote: {
        type: String,
        trim: true,
        default: 'This is a computer-generated quotation.',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('CompanySettings', companySettingsSchema);

