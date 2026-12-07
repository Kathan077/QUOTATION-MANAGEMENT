const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const notificationService = require('../services/notification.service');

const listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listNotifications({
    userId: req.user._id,
    query: req.query,
  });
  return ApiResponse.ok(
    res,
    { notifications: result.items, unreadCount: result.unreadCount },
    'Notifications fetched successfully',
    result.meta
  );
});

const getRemindersSummary = asyncHandler(async (req, res) => {
  const summary = await notificationService.getRemindersSummary({ user: req.user });
  return ApiResponse.ok(res, summary, 'In-software follow-up reminders fetched successfully');
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead({
    notificationId: req.params.id,
    userId: req.user._id,
  });
  return ApiResponse.ok(res, notification, 'Notification marked as read');
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead({ userId: req.user._id });
  return ApiResponse.ok(res, result, 'All notifications marked as read');
});

module.exports = {
  listNotifications,
  getRemindersSummary,
  markNotificationRead,
  markAllNotificationsRead,
};

