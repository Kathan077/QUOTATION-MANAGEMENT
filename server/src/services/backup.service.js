const mongoose = require('mongoose');
const XLSX = require('xlsx');
const { EJSON } = require('bson');
const { ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const EXCEL_CELL_LIMIT = 32000;

const createBackupFilename = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(
    date.getHours()
  )}${pad(date.getMinutes())}`;
  return `mechtech-backup-${stamp}.xlsx`;
};

const toReadableCellValue = (val) => {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'boolean' || typeof val === 'number') return val;
  if (typeof val === 'string') return val.slice(0, EXCEL_CELL_LIMIT);
  if (val && typeof val === 'object' && val._bsontype === 'ObjectId') {
    return val.toString();
  }
  if (typeof val === 'object') {
    const json = JSON.stringify(val);
    return json.length > EXCEL_CELL_LIMIT ? json.slice(0, EXCEL_CELL_LIMIT) : json;
  }
  return String(val);
};

const encodeDocToExcelRow = (doc) => {
  const row = {};
  Object.entries(doc).forEach(([key, val]) => {
    row[key] = toReadableCellValue(val);
  });

  const ejsonStr = EJSON.stringify(doc, { relaxed: false });
  if (ejsonStr.length <= EXCEL_CELL_LIMIT) {
    row._ejson = ejsonStr;
  } else {
    const chunks = Math.ceil(ejsonStr.length / EXCEL_CELL_LIMIT);
    for (let i = 0; i < chunks; i += 1) {
      row[`_ejson_${i}`] = ejsonStr.slice(i * EXCEL_CELL_LIMIT, (i + 1) * EXCEL_CELL_LIMIT);
    }
  }
  return row;
};

const decodeExcelRowToDoc = (row) => {
  if (typeof row._ejson === 'string' && row._ejson.trim()) {
    return EJSON.parse(row._ejson);
  }

  const chunkKeys = Object.keys(row)
    .filter((k) => /^_ejson_\d+$/.test(k))
    .sort((a, b) => Number(a.split('_')[2]) - Number(b.split('_')[2]));

  if (chunkKeys.length > 0) {
    const combined = chunkKeys.map((k) => row[k] || '').join('');
    if (combined.trim()) {
      return EJSON.parse(combined);
    }
  }

  const fallback = {};
  Object.entries(row).forEach(([k, v]) => {
    if (k.startsWith('_ejson')) return;
    if (v !== '') fallback[k] = v;
  });
  return fallback;
};

const sanitizeSheetName = (name) => name.replace(/[\\/*?:[\]]/g, '_').slice(0, 31);

/**
 * Exports all MongoDB collections into an Excel (.xlsx) workbook buffer.
 */
const exportExcelBackup = async ({ actor, reqMeta }) => {
  const db = mongoose.connection.db;
  if (!db) {
    throw ApiError.internal('Database connection is not active');
  }

  const collections = await db.listCollections().toArray();
  const workbook = XLSX.utils.book_new();
  const summaryRows = [];
  const createdAt = new Date().toISOString();

  for (const colInfo of collections) {
    const colName = colInfo.name;
    if (colName.startsWith('system.')) continue;

    const docs = await db.collection(colName).find({}).toArray();
    const rows = docs.map(encodeDocToExcelRow);
    const worksheet = rows.length
      ? XLSX.utils.json_to_sheet(rows)
      : XLSX.utils.aoa_to_sheet([['_empty']]);

    XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName(colName));
    summaryRows.push({
      collection: colName,
      sheetName: sanitizeSheetName(colName),
      count: docs.length,
      createdAt,
      database: mongoose.connection.name,
    });
  }

  const metaSheet = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(workbook, metaSheet, '_meta');

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  const filename = createBackupFilename();

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.SETTINGS,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityRef: filename,
    description: `${actor.name} exported full Excel database backup (${filename})`,
    metadata: {
      collectionsCount: summaryRows.length,
      totalRecords: summaryRows.reduce((sum, s) => sum + s.count, 0),
    },
    reqMeta,
  });

  return { buffer, filename, summary: summaryRows };
};

/**
 * Restores MongoDB collections from an uploaded MechTech Excel (.xlsx) backup workbook.
 */
const restoreExcelBackup = async ({ file, actor, reqMeta }) => {
  if (!file || !file.buffer) {
    throw ApiError.badRequest('Excel backup file (.xlsx) is required', [], 'BACKUP_FILE_REQUIRED');
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw ApiError.internal('Database connection is not active');
  }

  let workbook;
  try {
    workbook = XLSX.read(file.buffer, { type: 'buffer' });
  } catch {
    throw ApiError.badRequest('Invalid Excel backup file', [], 'INVALID_BACKUP_FILE');
  }

  if (!workbook.SheetNames.includes('_meta')) {
    throw ApiError.badRequest(
      'This Excel file is not a valid MechTech backup (missing _meta sheet)',
      [],
      'INVALID_BACKUP_FORMAT'
    );
  }

  const metaRows = XLSX.utils.sheet_to_json(workbook.Sheets._meta, { defval: '' });
  const sheetToCollection = new Map();
  metaRows.forEach((m) => {
    if (m.sheetName && m.collection) {
      sheetToCollection.set(String(m.sheetName), String(m.collection));
    }
  });

  const restored = [];
  for (const sheetName of workbook.SheetNames) {
    if (sheetName === '_meta') continue;
    const colName = sheetToCollection.get(sheetName) || sheetName;
    if (colName.startsWith('system.')) continue;

    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
    const docs = rows
      .filter((r) => !Object.prototype.hasOwnProperty.call(r, '_empty'))
      .map(decodeExcelRowToDoc);

    const collection = db.collection(colName);
    await collection.deleteMany({});
    if (docs.length > 0) {
      await collection.insertMany(docs, { ordered: false });
    }
    restored.push({ collection: colName, count: docs.length });
  }

  cacheService.bumpNamespace('dashboard');
  cacheService.del('companySettings');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.SETTINGS,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityRef: file.originalname || 'backup.xlsx',
    description: `${actor.name} restored database from Excel backup (${file.originalname || 'backup.xlsx'})`,
    metadata: {
      restoredCollections: restored.length,
      totalRecords: restored.reduce((sum, r) => sum + r.count, 0),
    },
    reqMeta,
  });

  return {
    restoredCollections: restored.length,
    totalRecords: restored.reduce((sum, r) => sum + r.count, 0),
    details: restored,
  };
};

module.exports = {
  exportExcelBackup,
  restoreExcelBackup,
};
