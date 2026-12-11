const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseAllowedOrigins = (raw = '') =>
  String(raw || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const isHostedRender = process.env.RENDER === 'true' || Boolean(process.env.RENDER_EXTERNAL_URL);
const clientUrls = parseAllowedOrigins(process.env.CLIENT_URL || 'http://localhost:5173');

const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isCrossSiteHttps: process.env.NODE_ENV === 'production' || isHostedRender,
  isTest: process.env.NODE_ENV === 'test',
  port: parsePositiveInt(process.env.PORT, 5000),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  mongoUri: process.env.MONGO_URI || '',
  clientUrl: clientUrls[0] || 'http://localhost:5173',
  clientUrls,
  allowedOriginPatterns: Object.freeze([
    /^https:\/\/quotation-management(-[a-z0-9-]+)?\.vercel\.app$/,
  ]),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || '',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET || '',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  rateLimit: {
    windowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    maxRequests: parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 300),
    authMaxRequests: parsePositiveInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS, 20),
  },
  seed: {
    adminName: process.env.SEED_ADMIN_NAME || 'Administrator',
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@sanmora.local',
    adminPhone: process.env.SEED_ADMIN_PHONE || '9999999999',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || '',
    companyName: process.env.SEED_COMPANY_NAME || 'MechTech Engineers',
    contactPerson: process.env.SEED_CONTACT_PERSON || 'Mr. Hashmukh',
    quotationPrefix: process.env.SEED_QUOTATION_PREFIX || 'MTE/QTN',
  },
  logLevel: process.env.LOG_LEVEL || 'info',
  maxUploadSizeMb: parsePositiveInt(process.env.MAX_UPLOAD_FILE_SIZE_MB, 5),
  backupDir: path.resolve(__dirname, '../..', process.env.BACKUP_DIR || './backups'),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folderPrefix: process.env.CLOUDINARY_FOLDER_PREFIX || 'mechtech',
  },
});

/**
 * Validates required runtime environment variables before starting the server.
 */
const validateEnv = () => {
  const required = [
    ['MONGO_URI', env.mongoUri],
    ['JWT_ACCESS_SECRET', env.jwt.accessSecret],
    ['JWT_REFRESH_SECRET', env.jwt.refreshSecret],
  ];

  const missing = required.filter(([, val]) => !val).map(([key]) => key);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};

module.exports = { env, validateEnv };

