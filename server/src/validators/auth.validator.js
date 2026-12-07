const Joi = require('joi');

const loginSchema = {
  body: Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().required(),
    password: Joi.string().min(1).required(),
  }),
};

const refreshTokenSchema = {
  body: Joi.object({
    refreshToken: Joi.string().trim().optional().allow(''),
  }),
};

const changePasswordSchema = {
  body: Joi.object({
    currentPassword: Joi.string().required(),
    newPassword: Joi.string()
      .min(8)
      .max(72)
      .invalid(Joi.ref('currentPassword'))
      .required()
      .messages({
        'any.invalid': 'New password must be different from current password',
      }),
    confirmPassword: Joi.string()
      .valid(Joi.ref('newPassword'))
      .required()
      .messages({
        'any.only': 'Confirm password must match new password',
      }),
  }),
};

module.exports = {
  loginSchema,
  refreshTokenSchema,
  changePasswordSchema,
};
