const path = require('path');
const { v2: cloudinary } = require('cloudinary');
const { env } = require('../config/env');
const logger = require('../config/logger');
const { deleteUploadedFileByUrl, deleteTempFilePath } = require('../utils/fileHelper');

const isCloudinaryEnabled = () =>
  Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

if (isCloudinaryEnabled()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

/**
 * Storage service abstraction supporting Cloudinary (when configured) with local disk fallback.
 */
const buildPublicUploadUrl = (folderName, filename) => {
  if (!filename) return '';
  return path.posix.join('/uploads', folderName, filename);
};

const extractFileMetadata = (folderName, file) => {
  if (!file) return null;
  return {
    url: buildPublicUploadUrl(folderName, file.filename),
    filename: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
  };
};

const uploadBufferToCloudinary = (folderName, file) =>
  new Promise((resolve, reject) => {
    const folder = `${env.cloudinary.folderPrefix}/${folderName}`.replace(/\/+/g, '/');
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          filename: result.public_id,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        });
      }
    );
    stream.end(file.buffer);
  });

const uploadFile = async (folderName, file) => {
  if (!file) return null;
  if (isCloudinaryEnabled() && file.buffer) {
    return uploadBufferToCloudinary(folderName, file);
  }
  return extractFileMetadata(folderName, file);
};

const extractCloudinaryPublicId = (url) => {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/upload/');
    if (parts.length < 2) return null;
    const afterUpload = parts[1].replace(/^v\d+\//, '');
    return afterUpload.replace(/\.[^/.]+$/, '');
  } catch {
    return null;
  }
};

const removeStoredFile = async (publicUrl) => {
  try {
    if (
      isCloudinaryEnabled() &&
      typeof publicUrl === 'string' &&
      publicUrl.includes('res.cloudinary.com')
    ) {
      const publicId = extractCloudinaryPublicId(publicUrl);
      if (publicId) {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
        return true;
      }
    }
    return await deleteUploadedFileByUrl(publicUrl);
  } catch (error) {
    logger.warn('Failed to remove old uploaded file', {
      publicUrl,
      error: error.message,
    });
    return false;
  }
};

const cleanupFilesOnError = async (filesInput) => {
  const files = Array.isArray(filesInput) ? filesInput : filesInput ? [filesInput] : [];
  await Promise.all(
    files.map((file) =>
      deleteTempFilePath(file?.path).catch((err) => {
        logger.warn('Failed to clean up temp upload file', {
          path: file?.path,
          error: err.message,
        });
      })
    )
  );
};

module.exports = {
  isCloudinaryEnabled,
  buildPublicUploadUrl,
  extractFileMetadata,
  uploadFile,
  removeStoredFile,
  cleanupFilesOnError,
};
