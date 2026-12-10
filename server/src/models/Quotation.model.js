const mongoose = require('mongoose');
const {
  QUOTATION_STATUSES,
  QUOTATION_STATUS_LIST,
  DISCOUNT_TYPES,
  DISCOUNT_TYPE_LIST,
  TAX_TYPES,
  TAX_TYPE_LIST,
} = require('../config/constants');

const quotationTechSpecSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
    unit: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const quotationItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    productCode: {
      type: String,
      trim: true,
      default: '',
    },
    make: {
      type: String,
      trim: true,
      default: '',
    },
    hsnCode: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    includeImage: {
      type: Boolean,
      default: false,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    technicalSpecs: {
      type: [quotationTechSpecSchema],
      default: [],
    },
    quantity: {
      type: Number,
      required: true,
      min: [0.001, 'Quantity must be greater than zero'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'Nos',
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative'],
    },
    discountType: {
      type: String,
      enum: DISCOUNT_TYPE_LIST,
      default: DISCOUNT_TYPES.NONE,
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxableAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstRate: {
      type: Number,
      default: 18,
      min: 0,
      max: 100,
    },
    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lineTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: true }
);

const additionalChargeSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, default: 0, min: 0, max: 100 },
    gstAmount: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const quotationStatusHistorySchema = new mongoose.Schema(
  {
    fromStatus: {
      type: String,
      enum: [...QUOTATION_STATUS_LIST, null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: QUOTATION_STATUS_LIST,
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const quotationSchema = new mongoose.Schema(
  {
    quotationGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    baseQuotationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    revisionNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    quotationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    parentQuotationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      default: null,
    },
    isLatestRevision: {
      type: Boolean,
      default: true,
    },
    revisionNotes: {
      type: String,
      trim: true,
      default: '',
    },
    subject: {
      type: String,
      trim: true,
      default: '',
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required'],
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
    },
    customerSnapshot: {
      companyName: { type: String, trim: true, default: '' },
      contactPersonName: { type: String, trim: true, default: '' },
      mobile: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      gstin: { type: String, trim: true, default: '' },
    },
    quotationDate: {
      type: Date,
      default: Date.now,
    },
    validityDate: {
      type: Date,
      required: [true, 'Quotation validity date is required'],
    },
    items: {
      type: [quotationItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'Quotation must include at least one product item',
      },
    },
    taxType: {
      type: String,
      enum: TAX_TYPE_LIST,
      default: TAX_TYPES.CGST_SGST,
    },
    subtotal: { type: Number, default: 0, min: 0 },
    overallDiscountType: {
      type: String,
      enum: DISCOUNT_TYPE_LIST,
      default: DISCOUNT_TYPES.NONE,
    },
    overallDiscountValue: { type: Number, default: 0, min: 0 },
    overallDiscountAmount: { type: Number, default: 0, min: 0 },
    additionalCharges: {
      type: [additionalChargeSchema],
      default: [],
    },
    totalAdditionalCharges: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, default: 0, min: 0 },
    cgstAmount: { type: Number, default: 0, min: 0 },
    sgstAmount: { type: Number, default: 0, min: 0 },
    igstAmount: { type: Number, default: 0, min: 0 },
    totalGst: { type: Number, default: 0, min: 0 },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0, min: 0 },
    amountInWords: { type: String, trim: true, default: '' },
    paymentTerms: { type: String, trim: true, default: '' },
    deliveryTerms: { type: String, trim: true, default: '' },
    termsAndConditions: { type: String, trim: true, default: '' },
    internalNotes: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: QUOTATION_STATUS_LIST,
      default: QUOTATION_STATUSES.DRAFT,
    },
    statusHistory: {
      type: [quotationStatusHistorySchema],
      default: [],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

quotationSchema.index({ quotationGroupId: 1, revisionNumber: -1 });
quotationSchema.index({ quotationGroupId: 1, revisionNumber: 1 }, { unique: true });
quotationSchema.index(
  { quotationGroupId: 1 },
  { unique: true, partialFilterExpression: { isLatestRevision: true } }
);
quotationSchema.index({ customerId: 1, isLatestRevision: 1 });
quotationSchema.index({ leadId: 1 });
quotationSchema.index({ status: 1, isLatestRevision: 1 });
quotationSchema.index({ assignedTo: 1, quotationDate: -1 });
quotationSchema.index({ validityDate: 1, status: 1 });

module.exports = mongoose.model('Quotation', quotationSchema);

