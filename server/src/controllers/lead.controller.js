const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const leadService = require('../services/lead.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const listLeads = asyncHandler(async (req, res) => {
  const result = await leadService.listLeads({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(
    res,
    { leads: result.items, categorySummary: result.categorySummary },
    'Leads fetched successfully',
    result.meta
  );
});

const getLeadById = asyncHandler(async (req, res) => {
  const lead = await leadService.getLeadById({
    leadId: req.params.id,
    user: req.user,
  });
  return ApiResponse.ok(res, lead, 'Lead details fetched successfully');
});

const createLead = asyncHandler(async (req, res) => {
  const lead = await leadService.createLead({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, lead, 'Lead created successfully');
});

const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead({
    leadId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, lead, 'Lead updated successfully');
});

const assignLead = asyncHandler(async (req, res) => {
  const lead = await leadService.assignLead({
    leadId: req.params.id,
    assignedTo: req.body.assignedTo,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, lead, 'Lead assigned successfully');
});

const updateLeadCategory = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLeadCategory({
    leadId: req.params.id,
    category: req.body.category,
    reason: req.body.reason,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, lead, 'Lead category updated successfully');
});

const convertLead = asyncHandler(async (req, res) => {
  const result = await leadService.convertLeadToCustomer({
    leadId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, result, 'Lead converted to customer successfully');
});

module.exports = {
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  assignLead,
  updateLeadCategory,
  convertLead,
};

