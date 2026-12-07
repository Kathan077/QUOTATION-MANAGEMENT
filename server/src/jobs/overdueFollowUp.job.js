const logger = require('../config/logger');
const { syncOverdueFollowUps } = require('../services/followUp.service');

/**
 * Marks past-due pending follow-ups as Overdue and generates in-software overdue alerts.
 */
const runOverdueFollowUpJob = async (referenceDate = new Date()) => {
  try {
    const result = await syncOverdueFollowUps(referenceDate);
    if (result.markedCount > 0 || result.notificationsCreated > 0) {
      logger.info('Overdue follow-up job completed', result);
    }
    return result;
  } catch (error) {
    logger.error('Overdue follow-up job failed', { error: error.message });
    return { markedCount: 0, notificationsCreated: 0, error: error.message };
  }
};

module.exports = { runOverdueFollowUpJob };

