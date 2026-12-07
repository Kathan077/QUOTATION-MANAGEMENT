const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const quotationService = require('../services/quotation.service');
const pdfService = require('../services/pdf.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const listQuotations = asyncHandler(async (req, res) => {
  const result = await quotationService.listQuotations({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, result.items, 'Quotations fetched successfully', result.meta);
});

const getQuotationById = asyncHandler(async (req, res) => {
  const quotation = await quotationService.getQuotationById({
    quotationId: req.params.id,
    user: req.user,
  });
  return ApiResponse.ok(res, quotation, 'Quotation fetched successfully');
});

const createQuotation = asyncHandler(async (req, res) => {
  const quotation = await quotationService.createQuotation({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, quotation, 'Quotation created successfully');
});

const updateQuotation = asyncHandler(async (req, res) => {
  const quotation = await quotationService.updateQuotation({
    quotationId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, quotation, 'Draft quotation updated successfully');
});

const reviseQuotation = asyncHandler(async (req, res) => {
  const revised = await quotationService.reviseQuotation({
    quotationId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, revised, 'Revised quotation created successfully');
});

const updateQuotationStatus = asyncHandler(async (req, res) => {
  const quotation = await quotationService.updateQuotationStatus({
    quotationId: req.params.id,
    status: req.body.status,
    remarks: req.body.remarks,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, quotation, 'Quotation status updated successfully');
});

const getQuotationRevisions = asyncHandler(async (req, res) => {
  const revisions = await quotationService.getQuotationRevisions({
    quotationId: req.params.id,
    user: req.user,
  });
  return ApiResponse.ok(res, revisions, 'Quotation revision history fetched successfully');
});

const downloadQuotationPdf = asyncHandler(async (req, res) => {
  const { buffer, filename } = await pdfService.generateQuotationPdf({
    quotationId: req.params.id,
    user: req.user,
    reqMeta: extractRequestMeta(req),
  });

  const disposition = req.query.inline === 'true' ? 'inline' : 'attachment';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);

  return res.status(200).send(buffer);
});

module.exports = {
  listQuotations,
  getQuotationById,
  createQuotation,
  updateQuotation,
  reviseQuotation,
  updateQuotationStatus,
  getQuotationRevisions,
  downloadQuotationPdf,
};

