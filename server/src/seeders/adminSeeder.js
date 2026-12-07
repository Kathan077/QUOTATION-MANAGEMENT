const { env, validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { USER_ROLES } = require('../config/constants');
const { FULL_ADMIN_PERMISSIONS } = require('../config/permissions');
const logger = require('../config/logger');
const User = require('../models/User.model');

/**
 * Idempotently creates the initial Administrator account if none exists.
 */
const seedInitialAdmin = async () => {
  const existingAdmin = await User.findOne({ email: env.seed.adminEmail.toLowerCase() });
  if (existingAdmin) {
    logger.info('Initial admin already exists', { email: existingAdmin.email });
    return { created: false, user: existingAdmin };
  }

  if (!env.seed.adminPassword) {
    throw new Error('SEED_ADMIN_PASSWORD must be configured before seeding admin');
  }

  const adminUser = await User.create({
    name: env.seed.adminName,
    email: env.seed.adminEmail,
    phone: env.seed.adminPhone,
    designation: 'Administrator',
    password: env.seed.adminPassword,
    role: USER_ROLES.ADMIN,
    permissions: FULL_ADMIN_PERMISSIONS,
    isActive: true,
  });

  logger.info('Initial admin account created successfully', { email: adminUser.email });
  return { created: true, user: adminUser };
};

if (require.main === module) {
  (async () => {
    try {
      validateEnv();
      await connectDB();
      const result = await seedInitialAdmin();
      console.log(
        result.created
          ? `Seeded admin account: ${result.user.email}`
          : `Admin account already exists: ${result.user.email}`
      );
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      logger.error('Admin seeder failed', { error: error.message });
      console.error('Admin seeder failed:', error.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { seedInitialAdmin };

