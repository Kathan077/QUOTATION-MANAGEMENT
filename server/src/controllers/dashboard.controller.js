const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const dashboardService = require('../services/dashboard.service');

const getDashboardSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary({ user: req.user });
  return ApiResponse.ok(res, summary, 'Dashboard summary fetched successfully');
});

module.exports = {
  getDashboardSummary,
};

