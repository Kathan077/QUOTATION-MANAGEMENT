const mongoose = require('mongoose');
const Counter = require('../models/Counter.model');
const { FOLLOW_UP_STATUSES } = require('../config/constants');
const logger = require('../config/logger');

/**
 * Generates an atomic sequential business code like CUST-0001, LEAD-0001, PROD-0001.
 */
const generateSequenceCode = async (counterKey, prefix, digits = 4, session = null) => {
  const options = { new: true, upsert: true, setDefaultsOnInsert: true };
  if (session) options.session = session;

  const counter = await Counter.findOneAndUpdate(
    { key: counterKey },
    { $inc: { seq: 1 } },
    options
  );
  return `${prefix}-${String(counter.seq).padStart(digits, '0')}`;
};

/**
 * Safely converts a string or ObjectId into a Mongoose ObjectId for aggregation $match stages.
 */
const toObjectId = (id) => {
  if (!id) return null;
  if (id instanceof mongoose.Types.ObjectId) return id;
  if (mongoose.Types.ObjectId.isValid(String(id))) {
    return new mongoose.Types.ObjectId(String(id));
  }
  return null;
};

/**
 * Assigns defined scalar fields from source to target document cleanly.
 */
const assignDefinedFields = (target, source, fields = []) => {
  for (const field of fields) {
    if (source[field] !== undefined) {
      target[field] = source[field];
    }
  }
};

/**
 * Merges partial updates into a nested Mongoose subdocument without erasing omitted subfields.
 */
const mergeSubdocument = (doc, fieldName, patch = {}) => {
  if (!patch || typeof patch !== 'object') return;
  const existing = doc[fieldName]?.toObject ? doc[fieldName].toObject() : doc[fieldName] || {};
  doc[fieldName] = { ...existing, ...patch };
};

/**
 * Canonical MongoDB filter matching overdue follow-ups (explicitly Overdue or past-due Pending).
 */
const buildOverdueFollowUpFilter = (todayStart) => ({
  $or: [
    { status: FOLLOW_UP_STATUSES.OVERDUE },
    { status: FOLLOW_UP_STATUSES.PENDING, scheduledDate: { $lt: todayStart } },
  ],
});

/**
 * Canonical MongoDB aggregation $cond condition evaluating whether a follow-up is overdue.
 */
const buildOverdueCondExpr = (todayStart) => ({
  $or: [
    { $eq: ['$status', FOLLOW_UP_STATUSES.OVERDUE] },
    {
      $and: [
        { $eq: ['$status', FOLLOW_UP_STATUSES.PENDING] },
        { $lt: ['$scheduledDate', todayStart] },
      ],
    },
  ],
});

/**
 * Normalizes a mobile number or string for duplicate comparison.
 */
const normalizeText = (value = '') => String(value).trim().toLowerCase().replace(/\s+/g, ' ');

const normalizeMobile = (mobile = '') => {
  const digits = String(mobile).replace(/\D+/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
};

const isStandaloneTransactionUnsupported = (error) => {
  const msg = String(error?.message || '');
  return (
    error?.code === 20 ||
    error?.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member')
  );
};

/**
 * Executes a multi-document operation inside a MongoDB ACID transaction when supported (Atlas/Replica Set),
 * gracefully falling back to direct execution on standalone local dev servers.
 */
const withTransaction = async (workFn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (error) {
    if (isStandaloneTransactionUnsupported(error)) {
      logger.warn('MongoDB standalone instance detected; executing operation without transaction session');
      return workFn(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

module.exports = {
  generateSequenceCode,
  toObjectId,
  assignDefinedFields,
  mergeSubdocument,
  buildOverdueFollowUpFilter,
  buildOverdueCondExpr,
  normalizeText,
  normalizeMobile,
  withTransaction,
};

