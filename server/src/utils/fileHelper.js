const fs = require('fs');
const path = require('path');

const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

/**
 * Sanitizes a base filename by stripping unsafe characters.
 */
const sanitizeFilename = (originalName = 'file') => {
  const ext = path.extname(originalName).toLowerCase();
  const base = path
    .basename(originalName, ext)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);

  return `${base || 'asset'}${ext}`;
};

/**
 * Safely deletes a file inside the server uploads directory.
 */
const deleteUploadedFileByUrl = async (publicUrl) => {
  if (!publicUrl || typeof publicUrl !== 'string' || !publicUrl.startsWith('/uploads/')) {
    return false;
  }

  const relativePath = publicUrl.replace(/^\/uploads\//, '');
  const resolvedPath = path.resolve(UPLOADS_ROOT, relativePath);

  if (!resolvedPath.startsWith(UPLOADS_ROOT + path.sep)) {
    return false;
  }

  try {
    await fs.promises.unlink(resolvedPath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
};

/**
 * Safely deletes a multer file on disk (used during validation/error cleanup).
 */
const deleteTempFilePath = async (filePath) => {
  if (!filePath) return false;
  try {
    await fs.promises.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
};

module.exports = {
  UPLOADS_ROOT,
  sanitizeFilename,
  deleteUploadedFileByUrl,
  deleteTempFilePath,
};

