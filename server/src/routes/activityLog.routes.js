const express = require('express');
const Joi = require('joi');
const activityLogController = require('../controllers/activityLog.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { ACTIVITY_MODULE_LIST, ACTIVITY_ACTION_LIST } = require('../config/constants');
const {
  objectIdSchema,
  paginationQueryFields,
  dateRangeQueryFields,
} = require('../validators/common.validator');

const listActivityLogsSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    ...dateRangeQueryFields,
    module: Joi.string().valid(...ACTIVITY_MODULE_LIST, ''),
    action: Joi.string().valid(...ACTIVITY_ACTION_LIST, ''),
    actorId: objectIdSchema('actor user ID').allow(''),
    entityId: objectIdSchema('entity ID').allow(''),
  }),
};

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('activityLogs', 'view'),
  validate(listActivityLogsSchema),
  activityLogController.listActivityLogs
);

module.exports = router;

