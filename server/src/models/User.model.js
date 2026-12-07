const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { USER_ROLES } = require('../config/constants');
const { DEFAULT_EMPLOYEE_PERMISSIONS, FULL_ADMIN_PERMISSIONS } = require('../config/permissions');

const permissionSchema = new mongoose.Schema(
  {
    customers: {
      view: { type: Boolean, default: true },
      viewAll: { type: Boolean, default: false },
      create: { type: Boolean, default: true },
      edit: { type: Boolean, default: true },
    },
    leads: {
      view: { type: Boolean, default: true },
      viewAll: { type: Boolean, default: false },
      create: { type: Boolean, default: true },
      edit: { type: Boolean, default: true },
      assign: { type: Boolean, default: false },
      convert: { type: Boolean, default: true },
    },
    products: {
      view: { type: Boolean, default: true },
      create: { type: Boolean, default: false },
      edit: { type: Boolean, default: false },
    },
    quotations: {
      view: { type: Boolean, default: true },
      viewAll: { type: Boolean, default: false },
      create: { type: Boolean, default: true },
      edit: { type: Boolean, default: true },
      revise: { type: Boolean, default: true },
      changeStatus: { type: Boolean, default: true },
      downloadPdf: { type: Boolean, default: true },
    },
    followUps: {
      view: { type: Boolean, default: true },
      viewAll: { type: Boolean, default: false },
      create: { type: Boolean, default: true },
      recordOutcome: { type: Boolean, default: true },
      reschedule: { type: Boolean, default: true },
    },
    reports: {
      view: { type: Boolean, default: true },
      viewAll: { type: Boolean, default: false },
    },
    users: {
      manage: { type: Boolean, default: false },
    },
    settings: {
      manage: { type: Boolean, default: false },
    },
    activityLogs: {
      view: { type: Boolean, default: false },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    designation: {
      type: String,
      trim: true,
      default: 'Sales Executive',
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.EMPLOYEE,
    },
    permissions: {
      type: permissionSchema,
      default: () => ({ ...DEFAULT_EMPLOYEE_PERMISSIONS }),
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    refreshTokenHashes: {
      type: [
        {
          tokenHash: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      select: false,
      default: [],
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ role: 1, isActive: 1 });

userSchema.pre('save', async function hashPasswordAndSyncPermissions() {
  if (this.role === USER_ROLES.ADMIN) {
    this.permissions = { ...FULL_ADMIN_PERMISSIONS };
  }

  if (this.isModified('password')) {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

/**
 * Compares a plaintext password candidate against the stored bcrypt hash.
 */
userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * Checks whether the user possesses a specific module/action permission.
 */
userSchema.methods.hasPermission = function hasPermission(moduleName, actionName) {
  if (!this.isActive) return false;
  if (this.role === USER_ROLES.ADMIN) return true;
  return Boolean(this.permissions?.[moduleName]?.[actionName]);
};

module.exports = mongoose.model('User', userSchema);

