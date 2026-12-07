const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    customerCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    companyName: {
      type: String,
      required: [true, 'Customer or company name is required'],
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
      line2: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      stateCode: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      country: { type: String, trim: true, default: 'India' },
    },
    businessDetails: {
      gstin: { type: String, trim: true, uppercase: true, default: '' },
      pan: { type: String, trim: true, uppercase: true, default: '' },
      industry: { type: String, trim: true, default: '' },
      businessType: { type: String, trim: true, default: '' },
      website: { type: String, trim: true, default: '' },
    },
    additionalInfo: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    sourceLeadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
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

customerSchema.index({ companyName: 1 });
customerSchema.index({ mobile: 1 });
customerSchema.index({ 'businessDetails.gstin': 1 });
customerSchema.index(
  { sourceLeadId: 1 },
  { unique: true, partialFilterExpression: { sourceLeadId: { $type: 'objectId' } } }
);
customerSchema.index({ assignedTo: 1, isActive: 1 });
customerSchema.index({ companyName: 'text', contactPersonName: 'text', mobile: 'text', email: 'text' });

module.exports = mongoose.model('Customer', customerSchema);

