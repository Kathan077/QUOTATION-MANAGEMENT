const ActivityLog = require('../models/ActivityLog.model');
const logger = require('../config/logger');
const { startOfDay, endOfDay } = require('../utils/dateHelper');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');

/**
 * Persists an audit trail entry for business-critical actions without interrupting primary flows on log failure.
 */
const recordActivity = async ({
  actor = null,
  module,
  action,
  entityId = null,
  entityRef = '',
  description,
  metadata = null,
  reqMeta = {},
}) => {
  try {
    return await ActivityLog.create({
      actorId: actor?._id || actor?.id || null,
      actorName: actor?.name || 'System',
      actorRole: actor?.role || 'system',
      module,
      action,
      entityId,
      entityRef,
      description,
      metadata,
      ipAddress: reqMeta.ipAddress || '',
      userAgent: reqMeta.userAgent || '',
    });
  } catch (error) {
    logger.error('Failed to record activity log', {
      module,
      action,
      error: error.message,
    });
    return null;
  }
};

/**
 * Extracts client IP and user-agent metadata from an Express request.
 */
const extractRequestMeta = (req) => ({
  ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
  userAgent: req?.headers?.['user-agent'] || '',
});

/**
 * Queries centralized activity logs with pagination and optional filters.
 */
const listActivityLogs = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query, ['createdAt']);
  const filter = {};

  if (query.module) filter.module = query.module;
  if (query.action) filter.action = query.action;
  if (query.actorId) filter.actorId = query.actorId;
  if (query.entityId) filter.entityId = query.entityId;
  if (query.fromDate || query.toDate) {
    filter.createdAt = {};
    if (query.fromDate) filter.createdAt.$gte = startOfDay(query.fromDate);
    if (query.toDate) filter.createdAt.$lte = endOfDay(query.toDate);
  }
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    filter.$or = [
      { description: regex },
      { entityRef: regex },
      { actorName: regex },
    ];
  }

  const [items, total] = await Promise.all([
    ActivityLog.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

module.exports = {
  recordActivity,
  extractRequestMeta,
  listActivityLogs,
};

