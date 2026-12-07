const express = require('express');
const Joi = require('joi');
const reportController = require('../controllers/report.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { QUOTATION_STATUS_LIST } = require('../config/constants');
const { objectIdSchema, dateRangeQueryFields } = require('../validators/common.validator');

const reportQuerySchema = {
  query: Joi.object({
    ...dateRangeQueryFields,
    assignedTo: objectIdSchema('assignedTo user ID').allow(''),
    customerId: objectIdSchema('customer ID').allow(''),
    status: Joi.string().valid(...QUOTATION_STATUS_LIST, ''),
  }),
};

const router = express.Router();

router.use(authenticate);
router.use(requirePermission('reports', 'view'));

router.get('/quotations', validate(reportQuerySchema), reportController.getQuotationReport);
router.get('/follow-ups', validate(reportQuerySchema), reportController.getFollowUpReport);
router.get('/leads', validate(reportQuerySchema), reportController.getLeadReport);
router.get('/employees', validate(reportQuerySchema), reportController.getEmployeeActivityReport);

module.exports = router;

