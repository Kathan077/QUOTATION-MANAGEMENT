const { cleanupFilesOnError } = require('../services/storage.service');

/**
 * Wraps a Multer middleware and automatically cleans up uploaded files if the request fails.
 */
const handleUpload = (multerMiddleware) => (req, res, next) => {
  multerMiddleware(req, res, (err) => {
    if (err) {
      return next(err);
    }

    res.on('finish', () => {
      if (res.statusCode >= 400 && !req.uploadedFilesCommitted) {
        const uploaded = [];
        if (req.file) uploaded.push(req.file);
        if (Array.isArray(req.files)) uploaded.push(...req.files);
        if (uploaded.length > 0) {
          cleanupFilesOnError(uploaded);
        }
      }
    });

    return next();
  });
};

module.exports = {
  handleUpload,
};

