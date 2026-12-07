const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const activityLogService = require('../services/activityLog.service');

const listActivityLogs = asyncHandler(async (req, res) => {
  const result = await activityLogService.listActivityLogs(req.query);
  return ApiResponse.ok(res, result.items, 'Activity logs fetched successfully', result.meta);
});

module.exports = {
  listActivityLogs,
};

