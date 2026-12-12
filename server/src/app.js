const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const { env } = require('./config/env');
const logger = require('./config/logger');
const ApiError = require('./utils/ApiError');
const { apiLimiter } = require('./middlewares/rateLimiter.middleware');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');
const apiV1Routes = require('./routes');

const app = express();

// Trust first proxy when running behind reverse proxies (Nginx, Render, Railway, AWS ALB)
app.set('trust proxy', 1);

// Security & HTTP hardening headers (allow cross-origin embedding for uploaded product/logo assets)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const LOCAL_DEV_ORIGIN_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

const isOriginAllowed = (origin) => {
  if (!origin) return true;
  const normalized = String(origin).trim().replace(/\/+$/, '');
  if (env.clientUrls.includes('*') || env.clientUrls.includes(normalized)) {
    return true;
  }
  if (!env.isCrossSiteHttps && LOCAL_DEV_ORIGIN_PATTERN.test(normalized)) {
    return true;
  }
  return env.allowedOriginPatterns.some((pattern) => pattern.test(normalized));
};

// CORS policy allowing configured client origins, project Vercel deployments, and local dev ports
app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      logger.warn('CORS blocked origin', { origin });
      return callback(ApiError.forbidden(`Origin ${origin} not allowed by CORS policy`, 'CORS_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With'],
    exposedHeaders: ['Content-Disposition', 'X-Idempotent-Replay'],
  })
);

// Request parsing & response compression
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// HTTP request logging routed through Winston
if (!env.isTest) {
  app.use(
    morgan(env.isProduction ? 'combined' : 'dev', {
      stream: {
        write: (message) => logger.info(message.trim()),
      },
    })
  );
}

// Serve uploaded static assets (product photos & company logo) with 1-day HTTP cache
app.use(
  '/uploads',
  express.static(path.resolve(__dirname, '../uploads'), {
    maxAge: '1d',
    etag: true,
  })
);

// Prevent shared proxy or browser caching of private API payloads
app.use(env.apiPrefix, (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Apply rate limiting across all versioned API routes
app.use(env.apiPrefix, apiLimiter, apiV1Routes);

// Root landing route
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Sanmora Quotation Management Software API',
    healthCheck: `${env.apiPrefix}/health`,
    dbDiagnostics: `${env.apiPrefix}/health/db-test`,
  });
});

// 404 & global error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

