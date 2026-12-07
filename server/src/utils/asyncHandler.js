/**
 * Wraps async Express route handlers to forward rejected promises to the global error handler.
 */
const asyncHandler = (requestHandler) => (req, res, next) => {
  Promise.resolve(requestHandler(req, res, next)).catch(next);
};

module.exports = asyncHandler;

