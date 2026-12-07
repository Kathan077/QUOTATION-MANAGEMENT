const mongoose = require('mongoose');

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    filename: { type: String, trim: true, default: '' },
    caption: { type: String, trim: true, default: '' },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: true }
);

const technicalSpecSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
    unit: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },
    productCode: {
      type: String,
      required: [true, 'Product code or identification number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    hsnCode: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    images: {
      type: [productImageSchema],
      default: [],
    },
    technicalSpecs: {
      type: [technicalSpecSchema],
      default: [],
    },
    unitPrice: {
      type: Number,
      required: [true, 'Product unit price is required'],
      min: [0, 'Unit price cannot be negative'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'Nos',
    },
    gstRate: {
      type: Number,
      default: 18,
      min: 0,
      max: 100,
    },
    additionalInfo: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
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

productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ productName: 'text', productCode: 'text', description: 'text', category: 'text' });

module.exports = mongoose.model('Product', productSchema);

