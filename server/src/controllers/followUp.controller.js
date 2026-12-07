const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const followUpService = require('../services/followUp.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const listFollowUps = asyncHandler(async (req, res) => {
  const result = await followUpService.listFollowUps({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, result.items, 'Follow-ups fetched successfully', result.meta);
});

const getFollowUpDashboard = asyncHandler(async (req, res) => {
  const data = await followUpService.getFollowUpDashboard({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, data, 'Follow-up dashboard fetched successfully');
});

const getFollowUpById = asyncHandler(async (req, res) => {
  const followUp = await followUpService.getFollowUpById({
    followUpId: req.params.id,
    user: req.user,
  });
  return ApiResponse.ok(res, followUp, 'Follow-up details fetched successfully');
});

const scheduleFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.scheduleFollowUp({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, followUp, 'Follow-up scheduled successfully');
});

const recordFollowUpActivity = asyncHandler(async (req, res) => {
  const followUp = await followUpService.recordFollowUpActivity({
    followUpId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, followUp, 'Follow-up activity recorded successfully');
});

const rescheduleFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.rescheduleFollowUp({
    followUpId: req.params.id,
    newDate: req.body.newDate,
    reason: req.body.reason,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, followUp, 'Follow-up rescheduled successfully');
});

const getQuotationFollowUpHistory = asyncHandler(async (req, res) => {
  const history = await followUpService.getQuotationFollowUpHistory({
    quotationId: req.params.quotationId,
    user: req.user,
  });
  return ApiResponse.ok(res, history, 'Quotation follow-up history fetched successfully');
});

module.exports = {
  listFollowUps,
  getFollowUpDashboard,
  getFollowUpById,
  scheduleFollowUp,
  recordFollowUpActivity,
  rescheduleFollowUp,
  getQuotationFollowUpHistory,
};

