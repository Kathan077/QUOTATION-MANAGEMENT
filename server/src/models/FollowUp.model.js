const mongoose = require('mongoose');
const {
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_STATUS_LIST,
  FOLLOW_UP_PRIORITIES,
  FOLLOW_UP_PRIORITY_LIST,
  QUOTATION_STATUS_LIST,
} = require('../config/constants');

const rescheduleHistorySchema = new mongoose.Schema(
  {
    previousDate: { type: Date, required: true },
    newDate: { type: Date, required: true },
    reason: { type: String, trim: true, default: '' },
    rescheduledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rescheduledAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const followUpOutcomeSchema = new mongoose.Schema(
  {
    followUpDate: { type: Date, default: null },
    customerNameSnapshot: { type: String, trim: true, default: '' },
    quotationNumberSnapshot: { type: String, trim: true, default: '' },
    employeeResponsible: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    communicationNotes: { type: String, trim: true, default: '' },
    customerResponse: { type: String, trim: true, default: '' },
    discussionDetails: { type: String, trim: true, default: '' },
    quotationStatusAtTime: {
      type: String,
      enum: [...QUOTATION_STATUS_LIST, null],
      default: null,
    },
    nextFollowUpDate: { type: Date, default: null },
    nextFollowUpId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FollowUp',
      default: null,
    },
    additionalRemarks: { type: String, trim: true, default: '' },
    recordedAt: { type: Date, default: null },
  },
  { _id: false }
);

const followUpSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required for scheduling a follow-up'],
    },
    quotationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      default: null,
    },
    followUpType: {
      type: String,
      enum: ['Quotation', 'General'],
      default: 'General',
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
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
    scheduledDate: {
      type: Date,
      required: [true, 'Next follow-up date is required'],
    },
    purpose: {
      type: String,
      required: [true, 'Follow-up purpose is required'],
      trim: true,
      maxlength: [300, 'Purpose cannot exceed 300 characters'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    priority: {
      type: String,
      enum: FOLLOW_UP_PRIORITY_LIST,
      default: FOLLOW_UP_PRIORITIES.MEDIUM,
    },
    status: {
      type: String,
      enum: FOLLOW_UP_STATUS_LIST,
      default: FOLLOW_UP_STATUSES.PENDING,
    },
    isOverdue: {
      type: Boolean,
      default: false,
    },
    overdueMarkedAt: {
      type: Date,
      default: null,
    },
    rescheduleHistory: {
      type: [rescheduleHistorySchema],
      default: [],
    },
    outcome: {
      type: followUpOutcomeSchema,
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

followUpSchema.index({ assignedTo: 1, status: 1, scheduledDate: 1 });
followUpSchema.index({ quotationId: 1, scheduledDate: -1 });
followUpSchema.index({ customerId: 1, scheduledDate: -1 });
followUpSchema.index({ isOverdue: 1, status: 1 });

module.exports = mongoose.model('FollowUp', followUpSchema);

