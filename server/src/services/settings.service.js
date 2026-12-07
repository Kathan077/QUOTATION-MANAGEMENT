const CompanySettings = require('../models/CompanySettings.model');
const { ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
const { seedCompanySettings } = require('../seeders/settingsSeeder');
const ApiError = require('../utils/ApiError');
const { assignDefinedFields, mergeSubdocument } = require('../utils/dbHelper');
const { extractFileMetadata, removeStoredFile } = require('./storage.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const SETTINGS_CACHE_KEY = 'settings:company';
const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;

const getOrInitSettingsDoc = async () => {
  let settings = await CompanySettings.findOne({ singletonKey: 'DEFAULT' });
  if (!settings) {
    const seeded = await seedCompanySettings();
    settings = seeded.settings;
  }
  return settings;
};

/**
 * Retrieves the cached singleton company settings document, initializing defaults if absent.
 */
const getCompanySettings = async () => {
  return cacheService.getOrSet(SETTINGS_CACHE_KEY, SETTINGS_CACHE_TTL_MS, async () => {
    const doc = await getOrInitSettingsDoc();
    return typeof doc.toObject === 'function' ? doc.toObject() : doc;
  });
};

const invalidateSettingsCaches = () => {
  cacheService.del(SETTINGS_CACHE_KEY);
  cacheService.delPrefix('pdf:');
};

/**
 * Updates company profile, bank details, and quotation defaults cleanly without overwriting omitted nested keys.
 */
const updateCompanySettings = async ({ payload, actor, reqMeta }) => {
  const settings = await getOrInitSettingsDoc();

  assignDefinedFields(settings, payload, [
    'companyName',
    'tagline',
    'contactPerson',
    'email',
    'phone',
    'alternatePhone',
    'website',
    'gstin',
    'pan',
  ]);

  if (payload.address) mergeSubdocument(settings, 'address', payload.address);
  if (payload.bankDetails) mergeSubdocument(settings, 'bankDetails', payload.bankDetails);
  if (payload.quotationConfig) {
    mergeSubdocument(settings, 'quotationConfig', payload.quotationConfig);
  }

  settings.updatedBy = actor._id;
  await settings.save();
  invalidateSettingsCaches();

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.SETTINGS,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: settings._id,
    entityRef: settings.companyName,
    description: `${actor.name} updated company & quotation settings`,
    metadata: { updatedSections: Object.keys(payload) },
    reqMeta,
  });

  return settings;
};

/**
 * Replaces the company logo image and cleans up the previous local file if present.
 */
const updateCompanyLogo = async ({ file, actor, reqMeta }) => {
  if (!file) {
    throw ApiError.badRequest('Company logo image file is required', [], 'LOGO_FILE_REQUIRED');
  }

  const settings = await getOrInitSettingsDoc();
  const previousLogoUrl = settings.logoUrl;
  const uploadedMeta = extractFileMetadata('company', file);

  settings.logoUrl = uploadedMeta.url;
  settings.updatedBy = actor._id;
  await settings.save();
  invalidateSettingsCaches();

  if (previousLogoUrl && previousLogoUrl !== uploadedMeta.url) {
    await removeStoredFile(previousLogoUrl);
  }

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.SETTINGS,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: settings._id,
    entityRef: settings.companyName,
    description: `${actor.name} updated the company branding logo`,
    metadata: { logoUrl: uploadedMeta.url },
    reqMeta,
  });

  return settings;
};

module.exports = {
  getCompanySettings,
  updateCompanySettings,
  updateCompanyLogo,
};
