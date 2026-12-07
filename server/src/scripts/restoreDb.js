const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');
const { EJSON } = require('bson');

const { env, validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const logger = require('../config/logger');

const resolveLatestBackupFolder = async (backupRoot = env.backupDir) => {
  const entries = await fs.promises.readdir(backupRoot, { withFileTypes: true });
  const folders = entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('backup-'))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  if (folders.length === 0) {
    throw new Error(`No backup directories found inside ${backupRoot}`);
  }
  return path.join(backupRoot, folders[0]);
};

/**
 * Verifies or applies an EJSON.gz MongoDB backup folder.
 * Defaults to dry-run verification unless apply=true is explicitly passed.
 */
const runDatabaseRestore = async ({ backupFolder = null, apply = false } = {}) => {
  const targetFolder = backupFolder
    ? path.resolve(backupFolder)
    : await resolveLatestBackupFolder();

  const manifestPath = path.join(targetFolder, 'manifest.json');
  const manifestRaw = await fs.promises.readFile(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);

  const db = mongoose.connection.db;
  const summary = [];

  for (const colMeta of manifest.collections || []) {
    const archivePath = path.join(targetFolder, colMeta.file);
    const compressed = await fs.promises.readFile(archivePath);
    const jsonString = zlib.gunzipSync(compressed).toString('utf8');
    const docs = EJSON.parse(jsonString);

    if (!Array.isArray(docs)) {
      throw new Error(`Corrupt archive format for collection ${colMeta.name}`);
    }

    if (apply) {
      const collection = db.collection(colMeta.name);
      await collection.deleteMany({});
      if (docs.length > 0) {
        await collection.insertMany(docs, { ordered: true });
      }
    }

    summary.push({
      collection: colMeta.name,
      expectedCount: colMeta.count,
      verifiedCount: docs.length,
      restored: apply,
    });
  }

  logger.info(apply ? 'MongoDB restore completed' : 'MongoDB backup dry-run verified', {
    targetFolder,
    collections: summary.length,
  });

  return { targetFolder, apply, summary };
};

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    const apply = args.includes('--apply');
    const dirArg = args.find((arg) => arg.startsWith('--dir='));
    const backupFolder = dirArg ? dirArg.slice(6) : null;

    try {
      validateEnv();
      await connectDB();
      const result = await runDatabaseRestore({ backupFolder, apply });
      console.log(
        `${result.apply ? 'Restored' : 'Verified (dry-run)'} backup from: ${result.targetFolder}`
      );
      console.table(result.summary);
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      logger.error('Database restore script failed', { error: error.message });
      console.error('Database restore script failed:', error.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { runDatabaseRestore };

