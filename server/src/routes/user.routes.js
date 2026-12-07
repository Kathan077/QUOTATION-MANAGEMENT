const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  userIdParamSchema,
  listUsersSchema,
  createUserSchema,
  updateUserSchema,
  updateUserPermissionsSchema,
  updateUserStatusSchema,
} = require('../validators/user.validator');

const router = express.Router();

router.use(authenticate);

// Lightweight dropdown endpoint accessible to any authenticated employee/admin
router.get('/assignable', userController.listAssignableEmployees);

// Admin / User-management protected routes
router.get(
  '/',
  requirePermission('users', 'manage'),
  validate(listUsersSchema),
  userController.listUsers
);
router.post(
  '/',
  requirePermission('users', 'manage'),
  validate(createUserSchema),
  userController.createUser
);
router.get(
  '/:id',
  requirePermission('users', 'manage'),
  validate(userIdParamSchema),
  userController.getUserById
);
router.put(
  '/:id',
  requirePermission('users', 'manage'),
  validate(updateUserSchema),
  userController.updateUser
);
router.patch(
  '/:id/permissions',
  requirePermission('users', 'manage'),
  validate(updateUserPermissionsSchema),
  userController.updateUserPermissions
);
router.patch(
  '/:id/status',
  requirePermission('users', 'manage'),
  validate(updateUserStatusSchema),
  userController.toggleUserStatus
);

module.exports = router;

