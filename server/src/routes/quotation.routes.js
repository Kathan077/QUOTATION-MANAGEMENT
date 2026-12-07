const express = require('express');
const quotationController = require('../controllers/quotation.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { enforceIdempotency } = require('../middlewares/idempotency.middleware');
const {
  quotationIdParamSchema,
  listQuotationsSchema,
  createQuotationSchema,
  updateQuotationSchema,
  reviseQuotationSchema,
  updateQuotationStatusSchema,
} = require('../validators/quotation.validator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('quotations', 'view'),
  validate(listQuotationsSchema),
  quotationController.listQuotations
);

router.post(
  '/',
  requirePermission('quotations', 'create'),
  validate(createQuotationSchema),
  enforceIdempotency,
  quotationController.createQuotation
);

router.get(
  '/:id',
  requirePermission('quotations', 'view'),
  validate(quotationIdParamSchema),
  quotationController.getQuotationById
);

router.put(
  '/:id',
  requirePermission('quotations', 'edit'),
  validate(updateQuotationSchema),
  quotationController.updateQuotation
);

router.post(
  '/:id/revise',
  requirePermission('quotations', 'revise'),
  validate(reviseQuotationSchema),
  enforceIdempotency,
  quotationController.reviseQuotation
);

router.patch(
  '/:id/status',
  requirePermission('quotations', 'changeStatus'),
  validate(updateQuotationStatusSchema),
  quotationController.updateQuotationStatus
);

router.get(
  '/:id/revisions',
  requirePermission('quotations', 'view'),
  validate(quotationIdParamSchema),
  quotationController.getQuotationRevisions
);

router.get(
  '/:id/pdf',
  requirePermission('quotations', 'downloadPdf'),
  validate(quotationIdParamSchema),
  quotationController.downloadQuotationPdf
);

module.exports = router;

