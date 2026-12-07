const crypto = require('crypto');
const cron = require('node-cron');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const logger = require('../config/logger');
const { runOverdueFollowUpJob } = require('./overdueFollowUp.job');
const { runDailyRemindersJob } = require('./dailyReminders.job');
const { runQuotationExpiryJob } = require('./quotationExpiry.job');

const jobLockSchema = new mongoose.Schema(
  {
    jobName: { type: String, required: true, unique: true },
    ownerId: { type: String, required: true },
    lockedUntil: { type: Date, required: true },
  },
  { versionKey: false, timestamps: true }
);

// Automatically cleans up expired locks in MongoDB
jobLockSchema.index({ lockedUntil: 1 }, { expireAfterSeconds: 0 });

const JobLock = mongoose.models.JobLock || mongoose.model('JobLock', jobLockSchema);

const scheduledTasks = [];

/**
 * Attempts to acquire a distributed lease lock in MongoDB for scheduled cron execution.
 * Prevents duplicate cron runs across load-balanced Node.js instances.
 */
const acquireJobLock = async (jobName, leaseMs = 5 * 60 * 1000) => {
  if (mongoose.connection.readyState !== 1) {
    return { acquired: false, ownerId: null };
  }

  const now = new Date();
  const lockedUntil = new Date(now.getTime() + leaseMs);
  const ownerId = `${process.pid}-${crypto.randomUUID()}`;

  try {
    await JobLock.findOneAndUpdate(
      {
        jobName,
        $or: [{ lockedUntil: { $lte: now } }, { ownerId }],
      },
      {
        $set: { ownerId, lockedUntil },
        $setOnInsert: { jobName },
      },
      {
        upsert: true,
        new: true,
      }
    );

    return { acquired: true, ownerId };
  } catch (error) {
    if (error.code === 11000) {
      return { acquired: false, ownerId: null };
    }
    throw error;
  }
};

/**
 * Releases a previously acquired distributed lock if still held by ownerId.
 */
const releaseJobLock = async (jobName, ownerId) => {
  if (!ownerId || mongoose.connection.readyState !== 1) {
    return;
  }
  await JobLock.deleteOne({ jobName, ownerId });
};

/**
 * Executes a background job under a distributed lock with optional post-run cooldown
 * so slight clock skew between instances does not re-trigger the same schedule tick.
 */
const runWithJobLock = async (
  jobName,
  jobFn,
  { leaseMs = 5 * 60 * 1000, cooldownMs = 30 * 1000 } = {}
) => {
  let lock = { acquired: false, ownerId: null };

  try {
    lock = await acquireJobLock(jobName, leaseMs);
    if (!lock.acquired) {
      logger.debug('Skipped cron execution; lock held by another instance', { jobName });
      return { skipped: true };
    }

    const result = await jobFn();

    if (cooldownMs > 0) {
      await JobLock.updateOne(
        { jobName, ownerId: lock.ownerId },
        { $set: { lockedUntil: new Date(Date.now() + cooldownMs) } }
      );
      lock.ownerId = null;
    }

    return result;
  } catch (error) {
    logger.error('Distributed cron execution error', { jobName, error: error.message });
    return { error: error.message };
  } finally {
    if (lock.ownerId) {
      await releaseJobLock(jobName, lock.ownerId).catch(() => {});
    }
  }
};

/**
 * Starts background cron jobs unless running in automated test mode.
 */
const startCronJobs = () => {
  if (env.isTest) {
    logger.info('Cron jobs disabled in test environment');
    return;
  }

  // Run an initial sweep right after startup (guarded by lock in multi-instance setups)
  setImmediate(async () => {
    await runWithJobLock('startup-maintenance-sweep', async () => {
      await runOverdueFollowUpJob();
      await runDailyRemindersJob();
      await runQuotationExpiryJob();
    });
  });

  // Check overdue follow-ups and due-today reminders every hour at minute 5
  scheduledTasks.push(
    cron.schedule('5 * * * *', async () => {
      await runWithJobLock('hourly-followup-sweep', async () => {
        await runOverdueFollowUpJob();
        await runDailyRemindersJob();
      });
    })
  );

  // Check quotation validity expiry daily at 00:15 AM
  scheduledTasks.push(
    cron.schedule('15 0 * * *', async () => {
      await runWithJobLock('daily-quotation-expiry', runQuotationExpiryJob);
    })
  );

  logger.info('Background automation cron jobs scheduled with distributed locking');
};

/**
 * Stops all scheduled cron tasks cleanly during graceful shutdown.
 */
const stopCronJobs = () => {
  while (scheduledTasks.length > 0) {
    const task = scheduledTasks.pop();
    task.stop();
  }
};

module.exports = {
  JobLock,
  acquireJobLock,
  releaseJobLock,
  runWithJobLock,
  startCronJobs,
  stopCronJobs,
};
