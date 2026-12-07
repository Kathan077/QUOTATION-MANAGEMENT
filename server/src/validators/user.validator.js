const Joi = require('joi');
const { USER_ROLES } = require('../config/constants');
const { createIdParamSchema, paginationQueryFields } = require('./common.validator');

const permissionsObjectSchema = Joi.object({
  customers: Joi.object({
    view: Joi.boolean(),
    viewAll: Joi.boolean(),
    create: Joi.boolean(),
    edit: Joi.boolean(),
  }),
  leads: Joi.object({
    view: Joi.boolean(),
    viewAll: Joi.boolean(),
    create: Joi.boolean(),
    edit: Joi.boolean(),
    assign: Joi.boolean(),
    convert: Joi.boolean(),
  }),
  products: Joi.object({
    view: Joi.boolean(),
    create: Joi.boolean(),
    edit: Joi.boolean(),
  }),
  quotations: Joi.object({
    view: Joi.boolean(),
    viewAll: Joi.boolean(),
    create: Joi.boolean(),
    edit: Joi.boolean(),
    revise: Joi.boolean(),
    changeStatus: Joi.boolean(),
    downloadPdf: Joi.boolean(),
  }),
  followUps: Joi.object({
    view: Joi.boolean(),
    viewAll: Joi.boolean(),
    create: Joi.boolean(),
    recordOutcome: Joi.boolean(),
    reschedule: Joi.boolean(),
  }),
  reports: Joi.object({
    view: Joi.boolean(),
    viewAll: Joi.boolean(),
  }),
  users: Joi.object({
    manage: Joi.boolean(),
  }),
  settings: Joi.object({
    manage: Joi.boolean(),
  }),
  activityLogs: Joi.object({
    view: Joi.boolean(),
  }),
});

const userIdParamSchema = createIdParamSchema('id', 'user ID');

const listUsersSchema = {
  query: Joi.object({
    ...paginationQueryFields,
    role: Joi.string().valid(...Object.values(USER_ROLES), ''),
    isActive: Joi.boolean(),
    sortBy: Joi.string().valid('name', 'email', 'role', 'createdAt', 'lastLoginAt'),
  }),
};

const createUserSchema = {
  body: Joi.object({
    name: Joi.string().trim().min(2).max(100).required(),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().required(),
    phone: Joi.string().trim().max(20).allow(''),
    designation: Joi.string().trim().max(80).allow(''),
    password: Joi.string().min(8).max(72).required(),
    role: Joi.string()
      .valid(...Object.values(USER_ROLES))
      .default(USER_ROLES.EMPLOYEE),
    permissions: permissionsObjectSchema.optional(),
    isActive: Joi.boolean().default(true),
  }),
};

const updateUserSchema = {
  params: userIdParamSchema.params,
  body: Joi.object({
    name: Joi.string().trim().min(2).max(100),
    email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim(),
    phone: Joi.string().trim().max(20).allow(''),
    designation: Joi.string().trim().max(80).allow(''),
    role: Joi.string().valid(...Object.values(USER_ROLES)),
    permissions: permissionsObjectSchema,
    isActive: Joi.boolean(),
    resetPassword: Joi.string().min(8).max(72).optional(),
  }).min(1),
};

const updateUserPermissionsSchema = {
  params: userIdParamSchema.params,
  body: Joi.object({
    permissions: permissionsObjectSchema.required(),
  }),
};

const updateUserStatusSchema = {
  params: userIdParamSchema.params,
  body: Joi.object({
    isActive: Joi.boolean().required(),
  }),
};

module.exports = {
  userIdParamSchema,
  listUsersSchema,
  createUserSchema,
  updateUserSchema,
  updateUserPermissionsSchema,
  updateUserStatusSchema,
};
