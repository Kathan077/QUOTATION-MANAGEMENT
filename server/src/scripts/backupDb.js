const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');
const { EJSON } = require('bson');

const { env, validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const logger = require('../config/logger');

const createBackupStamp = (date = new Date()) =>
  date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace('T', '-')
    .slice(0, 15);

/**
 * Exports all MongoDB collections to gzipped Extended JSON (EJSON) archives in server/backups/.
 */
const runDatabaseBackup = async (outputDir = env.backupDir) => {
  const timestamp = createBackupStamp();
  const backupFolder = path.join(outputDir, `backup-${timestamp}`);
  await fs.promises.mkdir(backupFolder, { recursive: true });

  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const manifest = {
    createdAt: new Date().toISOString(),
    database: mongoose.connection.name,
    format: 'ejson.gz',
    collections: [],
  };

  for (const colInfo of collections) {
    const colName = colInfo.name;
    if (colName.startsWith('system.')) continue;

    const docs = await db.collection(colName).find({}).toArray();
    const serialized = EJSON.stringify(docs, { relaxed: false });
    const compressed = zlib.gzipSync(Buffer.from(serialized, 'utf8'));

    const fileName = `${colName}.ejson.gz`;
    await fs.promises.writeFile(path.join(backupFolder, fileName), compressed);

    manifest.collections.push({
      name: colName,
      file: fileName,
      count: docs.length,
      sizeBytes: compressed.length,
    });
  }

  await fs.promises.writeFile(
    path.join(backupFolder, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  logger.info('MongoDB backup completed successfully', {
    backupFolder,
    collectionsCount: manifest.collections.length,
  });

  return { backupFolder, manifest };
};

if (require.main === module) {
  (async () => {
    try {
      validateEnv();
      await connectDB();
      const result = await runDatabaseBackup();
      console.log(`Backup created at: ${result.backupFolder}`);
      console.log(
        `Collections backed up: ${result.manifest.collections.map((c) => `${c.name}(${c.count})`).join(', ')}`
      );
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      logger.error('Database backup failed', { error: error.message });
      console.error('Database backup failed:', error.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { runDatabaseBackup };

