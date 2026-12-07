const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const reportService = require('../services/report.service');

const getQuotationReport = asyncHandler(async (req, res) => {
  const report = await reportService.getQuotationReport({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, report, 'Quotation report generated successfully');
});

const getFollowUpReport = asyncHandler(async (req, res) => {
  const report = await reportService.getFollowUpReport({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, report, 'Follow-up report generated successfully');
});

const getLeadReport = asyncHandler(async (req, res) => {
  const report = await reportService.getLeadReport({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, report, 'Lead report generated successfully');
});

const getEmployeeActivityReport = asyncHandler(async (req, res) => {
  const report = await reportService.getEmployeeActivityReport({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, report, 'Employee activity report generated successfully');
});

module.exports = {
  getQuotationReport,
  getFollowUpReport,
  getLeadReport,
  getEmployeeActivityReport,
};

