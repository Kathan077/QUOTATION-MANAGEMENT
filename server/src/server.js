const app = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { closePdfBrowser } = require('./services/pdf.service');
const { startCronJobs, stopCronJobs } = require('./jobs');
const logger = require('./config/logger');

let httpServer = null;

const shutdown = async (signal, exitCode = 0) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  try {
    stopCronJobs();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
      logger.info('HTTP server closed');
    }
    await closePdfBrowser();
    await disconnectDB();
  } catch (error) {
    logger.error('Error during graceful shutdown', { error: error.message });
    exitCode = 1;
  } finally {
    process.exit(exitCode);
  }
};

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();

    httpServer = app.listen(env.port, () => {
      logger.info(`Server running in ${env.nodeEnv} mode on port ${env.port}`, {
        healthUrl: `http://localhost:${env.port}${env.apiPrefix}/health`,
      });
      startCronJobs();
    });

    process.on('SIGINT', () => shutdown('SIGINT', 0));
    process.on('SIGTERM', () => shutdown('SIGTERM', 0));

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Promise Rejection', {
        error: reason instanceof Error ? reason.message : String(reason),
      });
      shutdown('unhandledRejection', 1);
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
      shutdown('uncaughtException', 1);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
};

startServer();

