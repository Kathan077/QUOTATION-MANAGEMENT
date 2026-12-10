const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const settingsService = require('../services/settings.service');
const backupService = require('../services/backup.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const getCompanySettings = asyncHandler(async (_req, res) => {
  const settings = await settingsService.getCompanySettings();
  return ApiResponse.ok(res, settings, 'Company settings fetched successfully');
});

const updateCompanySettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateCompanySettings({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, settings, 'Company settings updated successfully');
});

const uploadCompanyLogo = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateCompanyLogo({
    file: req.file,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  req.uploadedFilesCommitted = true;
  return ApiResponse.ok(res, settings, 'Company logo updated successfully');
});

const exportExcelBackup = asyncHandler(async (req, res) => {
  const { buffer, filename } = await backupService.exportExcelBackup({
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(buffer);
});

const restoreExcelBackup = asyncHandler(async (req, res) => {
  const result = await backupService.restoreExcelBackup({
    file: req.file,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, result, 'Database restored from Excel backup successfully');
});

module.exports = {
  getCompanySettings,
  updateCompanySettings,
  uploadCompanyLogo,
  exportExcelBackup,
  restoreExcelBackup,
};

