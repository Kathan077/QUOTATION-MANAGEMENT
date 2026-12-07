const express = require('express');
const settingsController = require('../controllers/settings.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { handleUpload } = require('../middlewares/upload.middleware');
const { companyLogoUpload } = require('../config/upload');
const { updateCompanySettingsSchema } = require('../validators/settings.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', settingsController.getCompanySettings);

router.put(
  '/',
  requirePermission('settings', 'manage'),
  validate(updateCompanySettingsSchema),
  settingsController.updateCompanySettings
);

router.post(
  '/logo',
  requirePermission('settings', 'manage'),
  handleUpload(companyLogoUpload.single('logo')),
  settingsController.uploadCompanyLogo
);

module.exports = router;

