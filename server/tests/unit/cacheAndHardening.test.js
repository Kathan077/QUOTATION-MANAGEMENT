const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Joi = require('joi');

const cacheService = require('../../src/services/cache.service');
const { acquirePdfSlot, releasePdfSlot, getPdfRenderStats } = require('../../src/services/pdf.service');
const { dateRangeQueryFields } = require('../../src/validators/common.validator');
const { createQuotationSchema } = require('../../src/validators/quotation.validator');
const { normalizeText, normalizeMobile } = require('../../src/utils/dbHelper');

describe('Unit: CacheService, PDF Semaphore, Normalizers & Validators', () => {
  it('enforces LRU eviction, TTL expiration, namespace bumps, and stampede coalescing', async () => {
    const { CacheService } = cacheService;
    const cache = new CacheService(3);

    cache.set('k1', 'v1', 5000);
    cache.set('k2', 'v2', 5000);
    cache.set('k3', 'v3', 5000);
    // Touch k1 so k2 becomes least-recently-used
    assert.equal(cache.get('k1'), 'v1');
    cache.set('k4', 'v4', 5000);

    assert.equal(cache.get('k2'), undefined);
    assert.equal(cache.get('k1'), 'v1');
    assert.equal(cache.get('k3'), 'v3');
    assert.equal(cache.get('k4'), 'v4');

    // Short TTL expiry
    cache.set('short', { ok: true }, 20);
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(cache.get('short'), undefined);

    // Namespace invalidation
    const dashKey1 = cache.buildNamespacedKey('dashboard', 'user1');
    cache.set(dashKey1, { count: 1 }, 5000);
    assert.equal(cache.get(dashKey1).count, 1);
    cache.bumpNamespace('dashboard');
    const dashKey2 = cache.buildNamespacedKey('dashboard', 'user1');
    assert.notEqual(dashKey1, dashKey2);
    assert.equal(cache.get(dashKey2), undefined);

    // Stampede coalescing: 5 parallel misses trigger loaderFn exactly once
    let loadCalls = 0;
    const loader = async () => {
      loadCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 25));
      return { computed: 42 };
    };

    const results = await Promise.all([
      cache.getOrSet('coalesce:key', 5000, loader),
      cache.getOrSet('coalesce:key', 5000, loader),
      cache.getOrSet('coalesce:key', 5000, loader),
      cache.getOrSet('coalesce:key', 5000, loader),
      cache.getOrSet('coalesce:key', 5000, loader),
    ]);

    assert.equal(loadCalls, 1);
    for (const r of results) {
      assert.equal(r.computed, 42);
    }
  });

  it('caps concurrent PDF render slots at MAX_CONCURRENT_PDF_JOBS and drains queued waiters FIFO', async () => {
    await Promise.all([acquirePdfSlot(), acquirePdfSlot(), acquirePdfSlot()]);
    assert.equal(getPdfRenderStats().activeJobs, 3);
    assert.equal(getPdfRenderStats().queuedJobs, 0);

    const order = [];
    const p4 = acquirePdfSlot().then(() => order.push('job-4'));
    const p5 = acquirePdfSlot().then(() => order.push('job-5'));

    assert.equal(getPdfRenderStats().activeJobs, 3);
    assert.equal(getPdfRenderStats().queuedJobs, 2);

    releasePdfSlot();
    await p4;
    releasePdfSlot();
    await p5;

    assert.deepEqual(order, ['job-4', 'job-5']);
    assert.equal(getPdfRenderStats().queuedJobs, 0);

    // Release remaining 3 active slots cleanly
    releasePdfSlot();
    releasePdfSlot();
    releasePdfSlot();
    assert.equal(getPdfRenderStats().activeJobs, 0);
  });

  it('normalizes text/mobiles cleanly and rejects reversed date ranges & quotation validity dates', () => {
    assert.equal(normalizeText('  Apex   Steels Pvt   Ltd  '), 'apex steels pvt ltd');
    assert.equal(normalizeMobile('+91 98765-43210'), '9876543210');

    const rangeSchema = Joi.object(dateRangeQueryFields);
    const badRange = rangeSchema.validate({
      fromDate: '2026-05-10',
      toDate: '2026-05-01',
    });
    assert.ok(badRange.error);

    const badQuotation = createQuotationSchema.body.validate({
      customerId: '507f1f77bcf86cd799439011',
      quotationDate: '2026-06-15',
      validityDate: '2026-06-10',
      items: [{ productName: 'Widget', quantity: 1, unitPrice: 100 }],
    });
    assert.ok(badQuotation.error);
  });
});

