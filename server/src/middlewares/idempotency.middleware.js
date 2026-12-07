const crypto = require('crypto');
const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

const idempotencySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    requestHash: { type: String, required: true },
    status: {
      type: String,
      enum: ['IN_PROGRESS', 'COMPLETED'],
      default: 'IN_PROGRESS',
    },
    statusCode: { type: Number, default: null },
    responseBody: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now, expires: 86400 },
  },
  { versionKey: false }
);

const IdempotencyKey =
  mongoose.models.IdempotencyKey || mongoose.model('IdempotencyKey', idempotencySchema);

const hashPayload = (body) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify(body || {}))
    .digest('hex');

/**
 * Prevents duplicate mutations caused by double-clicks or network retries when an Idempotency-Key header is sent.
 */
const enforceIdempotency = async (req, res, next) => {
  const rawKey = req.headers['idempotency-key'];
  if (!rawKey || typeof rawKey !== 'string') {
    return next();
  }

  const trimmedKey = rawKey.trim();
  if (trimmedKey.length === 0 || trimmedKey.length > 128) {
    return next(
      ApiError.badRequest(
        'Idempotency-Key header must be a non-empty string up to 128 characters',
        [],
        'INVALID_IDEMPOTENCY_KEY'
      )
    );
  }

  const actorScope = req.user?._id ? String(req.user._id) : req.ip || 'anon';
  const scopedKey = `${actorScope}:${req.method}:${req.baseUrl}${req.path}:${trimmedKey}`;
  const requestHash = hashPayload(req.body);

  try {
    await IdempotencyKey.create({
      key: scopedKey,
      requestHash,
      status: 'IN_PROGRESS',
    });
  } catch (error) {
    if (error.code !== 11000) {
      return next(error);
    }

    const existing = await IdempotencyKey.findOne({ key: scopedKey }).lean();
    if (!existing) {
      return next(
        ApiError.conflict('Duplicate request is currently being processed', 'REQUEST_IN_PROGRESS')
      );
    }

    if (existing.requestHash !== requestHash) {
      return next(
        ApiError.conflict(
          'Idempotency-Key cannot be reused with a different request payload',
          'IDEMPOTENCY_KEY_CONFLICT'
        )
      );
    }

    if (existing.status === 'IN_PROGRESS') {
      return next(
        ApiError.conflict(
          'An identical request is already in progress. Please wait.',
          'REQUEST_IN_PROGRESS'
        )
      );
    }

    res.setHeader('X-Idempotent-Replay', 'true');
    return res.status(existing.statusCode || 200).json(existing.responseBody);
  }

  const originalJson = res.json.bind(res);
  let finalized = false;

  res.json = (body) => {
    if (!finalized) {
      finalized = true;
      const statusCode = res.statusCode || 200;
      if (statusCode >= 500) {
        IdempotencyKey.deleteOne({ key: scopedKey }).catch(() => {});
      } else {
        IdempotencyKey.updateOne(
          { key: scopedKey },
          {
            $set: {
              status: 'COMPLETED',
              statusCode,
              responseBody: body,
            },
          }
        ).catch(() => {});
      }
    }
    return originalJson(body);
  };

  res.on('close', () => {
    if (!finalized) {
      finalized = true;
      IdempotencyKey.deleteOne({ key: scopedKey, status: 'IN_PROGRESS' }).catch(() => {});
    }
  });

  return next();
};

module.exports = {
  IdempotencyKey,
  enforceIdempotency,
};

