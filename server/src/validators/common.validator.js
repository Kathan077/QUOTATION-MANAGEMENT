const Joi = require('joi');

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = (label = 'ID') =>
  Joi.string()
    .pattern(OBJECT_ID_PATTERN)
    .messages({
      'string.pattern.base': `Invalid ${label} format`,
    });

const createIdParamSchema = (paramName = 'id', label = 'record ID') => ({
  params: Joi.object({
    [paramName]: objectIdSchema(label).required(),
  }),
});

const paginationQueryFields = {
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  search: Joi.string().trim().allow(''),
  sortOrder: Joi.string().valid('asc', 'desc'),
};

const dateRangeQueryFields = {
  fromDate: Joi.date().iso(),
  toDate: Joi.date()
    .iso()
    .when('fromDate', {
      is: Joi.exist(),
      then: Joi.date().iso().min(Joi.ref('fromDate')).messages({
        'date.min': 'toDate must be greater than or equal to fromDate',
      }),
    }),
};

module.exports = {
  OBJECT_ID_PATTERN,
  objectIdSchema,
  createIdParamSchema,
  paginationQueryFields,
  dateRangeQueryFields,
};

