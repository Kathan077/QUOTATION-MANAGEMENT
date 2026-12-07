const express = require('express');
const Joi = require('joi');
const notificationController = require('../controllers/notification.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { NOTIFICATION_TYPE_LIST } = require('../config/constants');
const { createIdParamSchema } = require('../validators/common.validator');

const notificationIdParamSchema = createIdParamSchema('id', 'notification ID');

const listNotificationsSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    unreadOnly: Joi.boolean(),
    type: Joi.string().valid(...NOTIFICATION_TYPE_LIST, ''),
  }),
};

const router = express.Router();

router.use(authenticate);

router.get('/reminders-summary', notificationController.getRemindersSummary);
router.patch('/read-all', notificationController.markAllNotificationsRead);
router.get('/', validate(listNotificationsSchema), notificationController.listNotifications);
router.patch(
  '/:id/read',
  validate(notificationIdParamSchema),
  notificationController.markNotificationRead
);

module.exports = router;

