const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('./env');
const ApiError = require('../utils/ApiError');
const { UPLOADS_ROOT, sanitizeFilename } = require('../utils/fileHelper');

const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ensureUploadSubdir = (subdir) => {
  const targetDir = path.join(UPLOADS_ROOT, subdir);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return targetDir;
};

const createImageDiskStorage = (subdir) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      try {
        const dir = ensureUploadSubdir(subdir);
        cb(null, dir);
      } catch (error) {
        cb(error);
      }
    },
    filename: (_req, file, cb) => {
      const cleanName = sanitizeFilename(file.originalname);
      const uniquePrefix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      cb(null, `${uniquePrefix}-${cleanName}`);
    },
  });

const imageFileFilter = (_req, file, cb) => {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
    return cb(
      ApiError.badRequest(
        'Invalid file type. Only JPEG, PNG, and WebP images are allowed.',
        [],
        'INVALID_FILE_TYPE'
      )
    );
  }
  return cb(null, true);
};

const isCloudinaryConfigured = () =>
  Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

const createImageUploader = (subdir) =>
  multer({
    storage: isCloudinaryConfigured() ? multer.memoryStorage() : createImageDiskStorage(subdir),
    fileFilter: imageFileFilter,
    limits: {
      fileSize: env.maxUploadSizeMb * 1024 * 1024,
    },
  });

const companyLogoUpload = createImageUploader('company');
const productImageUpload = createImageUploader('products');

const excelBackupUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/octet-stream',
    ];
    if (ext === '.xlsx' || ext === '.xls' || allowedMimes.includes(file.mimetype)) {
      return cb(null, true);
    }
    return cb(
      ApiError.badRequest(
        'Invalid file type. Only Excel (.xlsx) backup files are allowed.',
        [],
        'INVALID_FILE_TYPE'
      )
    );
  },
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
});

module.exports = {
  ALLOWED_IMAGE_MIME_TYPES,
  companyLogoUpload,
  productImageUpload,
  excelBackupUpload,
};

