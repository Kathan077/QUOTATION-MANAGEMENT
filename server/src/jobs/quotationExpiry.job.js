const Quotation = require('../models/Quotation.model');
const {
  QUOTATION_STATUSES,
  ACTIVITY_MODULES,
  ACTIVITY_ACTIONS,
} = require('../config/constants');
const logger = require('../config/logger');
const { startOfDay } = require('../utils/dateHelper');
const { recordActivity } = require('../services/activityLog.service');
const cacheService = require('../services/cache.service');

const EXPIRABLE_STATUSES = [
  QUOTATION_STATUSES.DRAFT,
  QUOTATION_STATUSES.SENT,
  QUOTATION_STATUSES.FOLLOW_UP_PENDING,
  QUOTATION_STATUSES.UNDER_NEGOTIATION,
  QUOTATION_STATUSES.ON_HOLD,
];

/**
 * Transitions active quotations past their validityDate to 'Expired' status.
 */
const runQuotationExpiryJob = async (referenceDate = new Date()) => {
  try {
    const cutoff = startOfDay(referenceDate);
    const expiredCandidates = await Quotation.find({
      status: { $in: EXPIRABLE_STATUSES },
      validityDate: { $lt: cutoff },
    });

    if (expiredCandidates.length === 0) {
      return { expiredCount: 0 };
    }

    let expiredCount = 0;
    for (const quotation of expiredCandidates) {
      const previousStatus = quotation.status;
      quotation.status = QUOTATION_STATUSES.EXPIRED;
      quotation.statusHistory.push({
        fromStatus: previousStatus,
        toStatus: QUOTATION_STATUSES.EXPIRED,
        remarks: 'Automatically marked Expired after validity date passed',
        changedBy: quotation.assignedTo || quotation.createdBy,
        changedAt: new Date(),
      });
      await quotation.save();
      expiredCount += 1;

      await recordActivity({
        actor: null,
        module: ACTIVITY_MODULES.QUOTATION,
        action: ACTIVITY_ACTIONS.AUTO_EXPIRE,
        entityId: quotation._id,
        entityRef: quotation.quotationNumber,
        description: `Quotation ${quotation.quotationNumber} automatically marked Expired`,
        metadata: { previousStatus, validityDate: quotation.validityDate },
      });
    }

    if (expiredCount > 0) {
      cacheService.bumpNamespace('dashboard');
    }

    logger.info('Quotation expiry job completed', { expiredCount });
    return { expiredCount };
  } catch (error) {
    logger.error('Quotation expiry job failed', { error: error.message });
    return { expiredCount: 0, error: error.message };
  }
};

module.exports = { runQuotationExpiryJob };

