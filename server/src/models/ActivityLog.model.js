const mongoose = require('mongoose');
const { ACTIVITY_MODULE_LIST, ACTIVITY_ACTION_LIST } = require('../config/constants');

const activityLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      trim: true,
      default: 'System',
    },
    actorRole: {
      type: String,
      trim: true,
      default: 'system',
    },
    module: {
      type: String,
      enum: ACTIVITY_MODULE_LIST,
      required: true,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTION_LIST,
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    entityRef: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
    userAgent: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

activityLogSchema.index({ module: 1, createdAt: -1 });
activityLogSchema.index({ actorId: 1, createdAt: -1 });
activityLogSchema.index({ entityId: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);

