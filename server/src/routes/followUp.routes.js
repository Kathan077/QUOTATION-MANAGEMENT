const Joi = require('joi');
const express = require('express');
const followUpController = require('../controllers/followUp.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { enforceIdempotency } = require('../middlewares/idempotency.middleware');
const {
  followUpIdParamSchema,
  quotationFollowUpParamSchema,
  listFollowUpsSchema,
  scheduleFollowUpSchema,
  recordFollowUpActivitySchema,
  rescheduleFollowUpSchema,
} = require('../validators/followUp.validator');

const { objectIdSchema } = require('../validators/common.validator');

const followUpDashboardQuerySchema = {
  query: Joi.object({
    assignedTo: objectIdSchema('assignedTo user ID').allow(''),
  }),
};

const router = express.Router();

router.use(authenticate);

router.get(
  '/dashboard',
  requirePermission('followUps', 'view'),
  validate(followUpDashboardQuerySchema),
  followUpController.getFollowUpDashboard
);

router.get(
  '/quotation/:quotationId/history',
  requirePermission('followUps', 'view'),
  validate(quotationFollowUpParamSchema),
  followUpController.getQuotationFollowUpHistory
);

router.get(
  '/',
  requirePermission('followUps', 'view'),
  validate(listFollowUpsSchema),
  followUpController.listFollowUps
);

router.post(
  '/',
  requirePermission('followUps', 'create'),
  validate(scheduleFollowUpSchema),
  enforceIdempotency,
  followUpController.scheduleFollowUp
);

router.get(
  '/:id',
  requirePermission('followUps', 'view'),
  validate(followUpIdParamSchema),
  followUpController.getFollowUpById
);

router.patch(
  '/:id/record',
  requirePermission('followUps', 'recordOutcome'),
  validate(recordFollowUpActivitySchema),
  followUpController.recordFollowUpActivity
);

router.patch(
  '/:id/reschedule',
  requirePermission('followUps', 'reschedule'),
  validate(rescheduleFollowUpSchema),
  followUpController.rescheduleFollowUp
);

module.exports = router;

