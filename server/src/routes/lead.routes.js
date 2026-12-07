const express = require('express');
const leadController = require('../controllers/lead.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { enforceIdempotency } = require('../middlewares/idempotency.middleware');
const {
  leadIdParamSchema,
  listLeadsSchema,
  createLeadSchema,
  updateLeadSchema,
  assignLeadSchema,
  updateLeadCategorySchema,
  convertLeadSchema,
} = require('../validators/lead.validator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('leads', 'view'),
  validate(listLeadsSchema),
  leadController.listLeads
);

router.post(
  '/',
  requirePermission('leads', 'create'),
  validate(createLeadSchema),
  enforceIdempotency,
  leadController.createLead
);

router.get(
  '/:id',
  requirePermission('leads', 'view'),
  validate(leadIdParamSchema),
  leadController.getLeadById
);

router.put(
  '/:id',
  requirePermission('leads', 'edit'),
  validate(updateLeadSchema),
  leadController.updateLead
);

router.patch(
  '/:id/assign',
  requirePermission('leads', 'assign'),
  validate(assignLeadSchema),
  leadController.assignLead
);

router.patch(
  '/:id/category',
  requirePermission('leads', 'edit'),
  validate(updateLeadCategorySchema),
  leadController.updateLeadCategory
);

router.post(
  '/:id/convert',
  requirePermission('leads', 'convert'),
  validate(convertLeadSchema),
  enforceIdempotency,
  leadController.convertLead
);

module.exports = router;

