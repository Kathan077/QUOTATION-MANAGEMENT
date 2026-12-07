const express = require('express');
const customerController = require('../controllers/customer.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { enforceIdempotency } = require('../middlewares/idempotency.middleware');
const {
  customerIdParamSchema,
  listCustomersSchema,
  createCustomerSchema,
  updateCustomerSchema,
  updateCustomerStatusSchema,
} = require('../validators/customer.validator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('customers', 'view'),
  validate(listCustomersSchema),
  customerController.listCustomers
);

router.post(
  '/',
  requirePermission('customers', 'create'),
  validate(createCustomerSchema),
  enforceIdempotency,
  customerController.createCustomer
);

router.get(
  '/:id',
  requirePermission('customers', 'view'),
  validate(customerIdParamSchema),
  customerController.getCustomerById
);

router.put(
  '/:id',
  requirePermission('customers', 'edit'),
  validate(updateCustomerSchema),
  customerController.updateCustomer
);

router.patch(
  '/:id/status',
  requirePermission('customers', 'edit'),
  validate(updateCustomerStatusSchema),
  customerController.toggleCustomerStatus
);

router.get(
  '/:id/quotations',
  requirePermission('customers', 'view'),
  validate(customerIdParamSchema),
  customerController.getCustomerQuotations
);

router.get(
  '/:id/follow-ups',
  requirePermission('customers', 'view'),
  validate(customerIdParamSchema),
  customerController.getCustomerFollowUps
);

module.exports = router;

