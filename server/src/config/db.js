const mongoose = require('mongoose');
const { env } = require('./env');
const logger = require('./logger');

const READY_STATE_LABELS = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let listenersRegistered = false;

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection disconnected');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB connection reconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', { error: err.message });
  });
};

/**
 * Establishes a MongoDB connection using Mongoose with safe production defaults.
 */
const connectDB = async () => {
  registerConnectionListeners();
  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 20,
    minPoolSize: 2,
  });

  logger.info('MongoDB connected successfully', {
    host: connection.connection.host,
    database: connection.connection.name,
  });

  return connection;
};

/**
 * Gracefully closes the active MongoDB connection.
 */
const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed gracefully');
  }
};

/**
 * Performs a real ping against MongoDB and returns connection health metadata.
 */
const getDbHealth = async () => {
  const stateCode = mongoose.connection.readyState;
  const state = READY_STATE_LABELS[stateCode] || 'unknown';

  if (stateCode !== 1 || !mongoose.connection.db) {
    return {
      status: state,
      readyState: stateCode,
      pingOk: false,
      latencyMs: null,
      database: null,
      host: null,
    };
  }

  const start = Date.now();
  await mongoose.connection.db.admin().ping();
  const latencyMs = Date.now() - start;

  return {
    status: state,
    readyState: stateCode,
    pingOk: true,
    latencyMs,
    database: mongoose.connection.name,
    host: mongoose.connection.host,
  };
};

module.exports = {
  connectDB,
  disconnectDB,
  getDbHealth,
};

