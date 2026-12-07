const express = require('express');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { getDbHealth } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const cacheService = require('../services/cache.service');

const User = require('../models/User.model');
const CompanySettings = require('../models/CompanySettings.model');
const Counter = require('../models/Counter.model');
const Customer = require('../models/Customer.model');
const Lead = require('../models/Lead.model');
const Product = require('../models/Product.model');
const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const Notification = require('../models/Notification.model');
const ActivityLog = require('../models/ActivityLog.model');

const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const settingsRoutes = require('./settings.routes');
const customerRoutes = require('./customer.routes');
const leadRoutes = require('./lead.routes');
const productRoutes = require('./product.routes');
const quotationRoutes = require('./quotation.routes');
const followUpRoutes = require('./followUp.routes');
const notificationRoutes = require('./notification.routes');
const dashboardRoutes = require('./dashboard.routes');
const reportRoutes = require('./report.routes');
const activityLogRoutes = require('./activityLog.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/settings', settingsRoutes);
router.use('/customers', customerRoutes);
router.use('/leads', leadRoutes);
router.use('/products', productRoutes);
router.use('/quotations', quotationRoutes);
router.use('/follow-ups', followUpRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/activity-logs', activityLogRoutes);

/**
 * Lightweight load-balancer liveness probe (process running, no DB round-trip).
 */
router.get('/health/live', (_req, res) => {
  return ApiResponse.ok(
    res,
    {
      status: 'alive',
      pid: process.pid,
      uptimeSeconds: Math.round(process.uptime()),
    },
    'API process is alive'
  );
});

/**
 * Load-balancer readiness probe confirming active MongoDB connectivity.
 */
router.get(
  '/health/ready',
  asyncHandler(async (_req, res) => {
    const dbHealth = await getDbHealth();
    const statusCode = dbHealth.pingOk ? 200 : 503;

    return res.status(statusCode).json(
      new ApiResponse(
        statusCode,
        {
          ready: Boolean(dbHealth.pingOk),
          database: dbHealth,
          cache: cacheService.getStats(),
        },
        dbHealth.pingOk ? 'API instance is ready to serve traffic' : 'API instance is not ready'
      )
    );
  })
);

/**
 * Health check endpoint verifying API liveness and real-time MongoDB ping.
 */
router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const dbHealth = await getDbHealth();
    const statusCode = dbHealth.pingOk ? 200 : 503;

    return res.status(statusCode).json(
      new ApiResponse(
        statusCode,
        {
          service: 'Quotation Management API',
          environment: env.nodeEnv,
          uptimeSeconds: Math.round(process.uptime()),
          registeredModels: mongoose.modelNames(),
          database: dbHealth,
          cache: cacheService.getStats(),
        },
        dbHealth.pingOk
          ? 'API and MongoDB connection are healthy'
          : 'API is running but MongoDB is unavailable'
      )
    );
  })
);

/**
 * Diagnostics endpoint running read queries across all 10 collections to verify schema readiness.
 */
router.get(
  '/health/db-test',
  asyncHandler(async (_req, res) => {
    const dbHealth = await getDbHealth();

    const [
      usersCount,
      settingsDoc,
      countersCount,
      customersCount,
      leadsCount,
      productsCount,
      quotationsCount,
      followUpsCount,
      notificationsCount,
      activityLogsCount,
    ] = await Promise.all([
      User.countDocuments(),
      CompanySettings.findOne({ singletonKey: 'DEFAULT' })
        .select('companyName quotationConfig.prefix')
        .lean(),
      Counter.countDocuments(),
      Customer.countDocuments(),
      Lead.countDocuments(),
      Product.countDocuments(),
      Quotation.countDocuments(),
      FollowUp.countDocuments(),
      Notification.countDocuments(),
      ActivityLog.countDocuments(),
    ]);

    return ApiResponse.ok(
      res,
      {
        database: dbHealth,
        cache: cacheService.getStats(),
        modelsCount: mongoose.modelNames().length,
        models: mongoose.modelNames(),
        collectionChecks: {
          usersCount,
          companySettingsSeeded: Boolean(settingsDoc),
          companyName: settingsDoc?.companyName || null,
          quotationPrefix: settingsDoc?.quotationConfig?.prefix || null,
          countersCount,
          customersCount,
          leadsCount,
          productsCount,
          quotationsCount,
          followUpsCount,
          notificationsCount,
          activityLogsCount,
        },
      },
      'MongoDB diagnostics query succeeded across all 10 models'
    );
  })
);

module.exports = router;
