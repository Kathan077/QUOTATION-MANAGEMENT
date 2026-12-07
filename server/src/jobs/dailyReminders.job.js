const FollowUp = require('../models/FollowUp.model');
const { FOLLOW_UP_STATUSES, NOTIFICATION_TYPES } = require('../config/constants');
const logger = require('../config/logger');
const { startOfDay, endOfDay } = require('../utils/dateHelper');
const { createNotificationSafe } = require('../services/notification.service');

/**
 * Generates deduplicated in-software notifications for follow-ups scheduled for today.
 */
const runDailyRemindersJob = async (referenceDate = new Date()) => {
  try {
    const todayStart = startOfDay(referenceDate);
    const todayEnd = endOfDay(referenceDate);
    const dayStamp = new Date(referenceDate).toISOString().slice(0, 10);

    const dueToday = await FollowUp.find({
      status: { $in: [FOLLOW_UP_STATUSES.PENDING, FOLLOW_UP_STATUSES.OVERDUE] },
      scheduledDate: { $gte: todayStart, $lte: todayEnd },
    })
      .populate('customerId', 'companyName')
      .populate('quotationId', 'quotationNumber')
      .lean();

    let createdCount = 0;
    for (const item of dueToday) {
      const customerName = item.customerId?.companyName || 'Customer';
      const quoteNumber = item.quotationId?.quotationNumber || '';

      const created = await createNotificationSafe({
        recipientId: item.assignedTo,
        type: NOTIFICATION_TYPES.FOLLOWUP_DUE_TODAY,
        title: 'Follow-up Due Today',
        message: `Follow-up scheduled today for ${customerName}${quoteNumber ? ` (${quoteNumber})` : ''}: ${item.purpose}`,
        relatedModule: 'followUp',
        relatedId: item._id,
        dueDate: item.scheduledDate,
        dedupeKey: `due-today:${item._id}:${dayStamp}`,
      });

      if (created) createdCount += 1;
    }

    if (createdCount > 0) {
      logger.info('Daily follow-up reminder job completed', {
        dueTodayTotal: dueToday.length,
        notificationsCreated: createdCount,
      });
    }

    return { dueTodayTotal: dueToday.length, notificationsCreated: createdCount };
  } catch (error) {
    logger.error('Daily follow-up reminder job failed', { error: error.message });
    return { dueTodayTotal: 0, notificationsCreated: 0, error: error.message };
  }
};

module.exports = { runDailyRemindersJob };

