const Notification = require('../models/Notification.model');
const FollowUp = require('../models/FollowUp.model');
const { FOLLOW_UP_STATUSES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { startOfDay, endOfDay, addDays } = require('../utils/dateHelper');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { buildScopedFilter } = require('../middlewares/scope.middleware');

/**
 * Creates an in-software notification, ignoring duplicate dedupeKey conflicts safely.
 */
const createNotificationSafe = async (payload) => {
  try {
    return await Notification.create(payload);
  } catch (error) {
    if (error.code === 11000) {
      return null;
    }
    throw error;
  }
};

/**
 * Lists in-software notifications for the authenticated user.
 */
const listNotifications = async ({ userId, query = {} }) => {
  const { page, limit, skip } = parsePagination(query, ['createdAt']);
  const filter = { recipientId: userId };

  if (query.unreadOnly === true || query.unreadOnly === 'true') {
    filter.isRead = false;
  }
  if (query.type) {
    filter.type = query.type;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Returns live in-software follow-up reminder counts and urgent alert items for the navbar bell.
 */
const getRemindersSummary = async ({ user }) => {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();
  const upcomingEnd = endOfDay(addDays(todayStart, 7));

  const activeStatuses = [FOLLOW_UP_STATUSES.PENDING, FOLLOW_UP_STATUSES.OVERDUE];
  const baseScope = buildScopedFilter(user, 'followUps', {}, ['assignedTo', 'createdBy']);

  const [unreadNotifications, dueTodayItems, overdueItems, upcomingCount] = await Promise.all([
    Notification.countDocuments({ recipientId: user._id, isRead: false }),
    FollowUp.find({
      $and: [
        baseScope,
        {
          status: { $in: activeStatuses },
          scheduledDate: { $gte: todayStart, $lte: todayEnd },
        },
      ],
    })
      .populate('customerId', 'companyName contactPersonName mobile')
      .populate('quotationId', 'quotationNumber status grandTotal')
      .sort({ scheduledDate: 1 })
      .limit(10)
      .lean(),
    FollowUp.find({
      $and: [
        baseScope,
        {
          status: { $in: activeStatuses },
          scheduledDate: { $lt: todayStart },
        },
      ],
    })
      .populate('customerId', 'companyName contactPersonName mobile')
      .populate('quotationId', 'quotationNumber status grandTotal')
      .sort({ scheduledDate: 1 })
      .limit(10)
      .lean(),
    FollowUp.countDocuments({
      $and: [
        baseScope,
        {
          status: FOLLOW_UP_STATUSES.PENDING,
          scheduledDate: { $gt: todayEnd, $lte: upcomingEnd },
        },
      ],
    }),
  ]);

  return {
    unreadNotifications,
    dueTodayCount: dueTodayItems.length,
    overdueCount: overdueItems.length,
    upcomingCount,
    dueTodayItems,
    overdueItems,
  };
};

/**
 * Marks a single notification as read for its owner.
 */
const markNotificationRead = async ({ notificationId, userId }) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, recipientId: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );

  if (!notification) {
    throw ApiError.notFound('Notification not found');
  }

  return notification;
};

/**
 * Marks all unread notifications for the user as read.
 */
const markAllNotificationsRead = async ({ userId }) => {
  const result = await Notification.updateMany(
    { recipientId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return { modifiedCount: result.modifiedCount };
};

module.exports = {
  createNotificationSafe,
  listNotifications,
  getRemindersSummary,
  markNotificationRead,
  markAllNotificationsRead,
};

