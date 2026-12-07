const mongoose = require('mongoose');
const { LEAD_CATEGORIES, LEAD_CATEGORY_LIST } = require('../config/constants');

const leadCategoryHistorySchema = new mongoose.Schema(
  {
    fromCategory: {
      type: String,
      enum: [...LEAD_CATEGORY_LIST, null],
      default: null,
    },
    toCategory: {
      type: String,
      enum: LEAD_CATEGORY_LIST,
      required: true,
    },
    reason: {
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

const leadSchema = new mongoose.Schema(
  {
    leadCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    companyName: {
      type: String,
      required: [true, 'Lead company or customer name is required'],
      trim: true,
      maxlength: [160, 'Company name cannot exceed 160 characters'],
    },
    contactPersonName: {
      type: String,
      required: [true, 'Contact person name is required'],
      trim: true,
      maxlength: [100, 'Contact person name cannot exceed 100 characters'],
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
    },
    alternateMobile: {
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
    address: {
      line1: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      country: { type: String, trim: true, default: 'India' },
    },
    source: {
      type: String,
      trim: true,
      default: 'Direct Inquiry',
    },
    requirementSummary: {
      type: String,
      trim: true,
      default: '',
    },
    estimatedValue: {
      type: Number,
      min: 0,
      default: 0,
    },
    category: {
      type: String,
      enum: LEAD_CATEGORY_LIST,
      default: LEAD_CATEGORIES.NEW,
    },
    categoryHistory: {
      type: [leadCategoryHistorySchema],
      default: [],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    convertedCustomerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    convertedAt: {
      type: Date,
      default: null,
    },
    lastFollowUpAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    isArchived: {
      type: Boolean,
      default: false,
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

leadSchema.index({ category: 1, assignedTo: 1 });
leadSchema.index({ createdAt: -1 });
leadSchema.index({ companyName: 'text', contactPersonName: 'text', mobile: 'text', email: 'text' });

module.exports = mongoose.model('Lead', leadSchema);

