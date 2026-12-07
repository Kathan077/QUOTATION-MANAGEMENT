const { env, validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const logger = require('../config/logger');
const CompanySettings = require('../models/CompanySettings.model');

/**
 * Idempotently creates the default CompanySettings singleton document if missing.
 */
const seedCompanySettings = async () => {
  const existing = await CompanySettings.findOne({ singletonKey: 'DEFAULT' });
  if (existing) {
    logger.info('CompanySettings already exists', { companyName: existing.companyName });
    return { created: false, settings: existing };
  }

  const settings = await CompanySettings.create({
    singletonKey: 'DEFAULT',
    companyName: env.seed.companyName,
    contactPerson: env.seed.contactPerson,
    quotationConfig: {
      prefix: env.seed.quotationPrefix,
    },
  });

  logger.info('Default CompanySettings seeded successfully', {
    companyName: settings.companyName,
  });
  return { created: true, settings };
};

if (require.main === module) {
  (async () => {
    try {
      validateEnv();
      await connectDB();
      const result = await seedCompanySettings();
      console.log(
        result.created
          ? `Seeded company settings for: ${result.settings.companyName}`
          : `Company settings already exist for: ${result.settings.companyName}`
      );
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      logger.error('Settings seeder failed', { error: error.message });
      console.error('Settings seeder failed:', error.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { seedCompanySettings };

