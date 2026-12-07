const ApiError = require('../utils/ApiError');

/**
 * Validates request body, query, and/or params against Joi schemas.
 */
const validate = (schemas = {}) => (req, _res, next) => {
  const validationErrors = [];
  const locations = ['params', 'query', 'body'];

  for (const location of locations) {
    const schema = schemas[location];
    if (!schema) continue;

    const { error, value } = schema.validate(req[location], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      for (const detail of error.details) {
        validationErrors.push({
          location,
          field: detail.path.join('.'),
          message: detail.message.replace(/"/g, ''),
        });
      }
    } else {
      req[location] = value;
    }
  }

  if (validationErrors.length > 0) {
    return next(ApiError.badRequest('Validation failed', validationErrors, 'VALIDATION_ERROR'));
  }

  return next();
};

module.exports = validate;

