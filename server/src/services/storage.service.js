const path = require('path');
const logger = require('../config/logger');
const { deleteUploadedFileByUrl, deleteTempFilePath } = require('../utils/fileHelper');

/**
 * Storage service abstraction so local disk uploads can be swapped for S3/Cloudinary cleanly.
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

const removeStoredFile = async (publicUrl) => {
  try {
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
  buildPublicUploadUrl,
  extractFileMetadata,
  removeStoredFile,
  cleanupFilesOnError,
};

