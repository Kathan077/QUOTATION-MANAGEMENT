const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../../src/app');
const { env, validateEnv } = require('../../src/config/env');
const { connectDB, disconnectDB } = require('../../src/config/db');
const User = require('../../src/models/User.model');
const Customer = require('../../src/models/Customer.model');
const Lead = require('../../src/models/Lead.model');
const Product = require('../../src/models/Product.model');
const Quotation = require('../../src/models/Quotation.model');
const FollowUp = require('../../src/models/FollowUp.model');
const Notification = require('../../src/models/Notification.model');
const ActivityLog = require('../../src/models/ActivityLog.model');
const { IdempotencyKey } = require('../../src/middlewares/idempotency.middleware');
const { acquireJobLock, releaseJobLock, runWithJobLock, JobLock } = require('../../src/jobs');
const { seedInitialAdmin } = require('../../src/seeders/adminSeeder');
const { seedCompanySettings } = require('../../src/seeders/settingsSeeder');
const { closePdfBrowser } = require('../../src/services/pdf.service');
const cacheService = require('../../src/services/cache.service');
const { addDays } = require('../../src/utils/dateHelper');

const RUN_TAG = `HRD${Date.now().toString().slice(-6)}`;
const EMP_EMAIL = `hardening.emp.${RUN_TAG.toLowerCase()}@mechtech.local`;
const EMP_PASS = 'Hardening@123';
const RAND_4 = String(Math.floor(1000 + Math.random() * 8999));
const UNIQUE_GSTIN = `24AABCH${RAND_4}K1Z5`;

let server;
let baseUrl;
let adminToken;
let empId;
let empToken;

const createdCustomerIds = [];
const createdLeadIds = [];
const createdProductIds = [];
const createdQuotationIds = [];
const createdFollowUpIds = [];
const createdLockNames = [];
const usedIdempotencyKeys = [];

const apiRequest = async (
  routePath,
  { method = 'GET', token = null, body = null, headers: extraHeaders = {} } = {}
) => {
  const headers = { ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl}/api/v1${routePath}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const arr = await response.arrayBuffer();
    return {
      status: response.status,
      headers: response.headers,
      buffer: Buffer.from(arr),
    };
  }

  const json = await response.json();
  return { status: response.status, headers: response.headers, json };
};

describe('Hardening Integration: Duplicate Guards, Idempotency, Transactions, Caching, Reports & Locks', () => {
  before(async () => {
    validateEnv();
    await connectDB();
    await seedInitialAdmin();
    await seedCompanySettings();
    cacheService.clearAll();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    const adminLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: env.seed.adminEmail, password: env.seed.adminPassword },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.json.data.accessToken;

    const empCreate = await apiRequest('/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: `Hardening Emp ${RUN_TAG}`,
        email: EMP_EMAIL,
        password: EMP_PASS,
        phone: '9876500111',
        designation: 'Senior Sales Engineer',
        role: 'employee',
        permissions: {
          customers: { view: true, viewAll: false, create: true, edit: true },
          leads: { view: true, viewAll: false, create: true, edit: true, convert: true },
          quotations: {
            view: true,
            viewAll: false,
            create: true,
            edit: true,
            revise: true,
            changeStatus: true,
            downloadPdf: true,
          },
          followUps: {
            view: true,
            viewAll: false,
            create: true,
            recordOutcome: true,
            reschedule: true,
          },
          reports: { view: true, viewAll: false },
        },
      },
    });
    assert.equal(empCreate.status, 201);
    empId = empCreate.json.data._id;

    const empLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: EMP_EMAIL, password: EMP_PASS },
    });
    assert.equal(empLogin.status, 200);
    empToken = empLogin.json.data.accessToken;
  });

  after(async () => {
    await closePdfBrowser();
    await Notification.deleteMany({
      $or: [
        { recipientId: empId },
        { relatedId: { $in: [...createdLeadIds, ...createdFollowUpIds] } },
      ],
    });
    await FollowUp.deleteMany({ _id: { $in: createdFollowUpIds } });
    await Quotation.deleteMany({
      $or: [
        { _id: { $in: createdQuotationIds } },
        { customerId: { $in: createdCustomerIds } },
      ],
    });
    await Lead.deleteMany({
      $or: [
        { _id: { $in: createdLeadIds } },
        { convertedCustomerId: { $in: createdCustomerIds } },
      ],
    });
    await Product.deleteMany({ _id: { $in: createdProductIds } });
    await Customer.deleteMany({ _id: { $in: createdCustomerIds } });
    await ActivityLog.deleteMany({
      $or: [
        { actorId: empId },
        { entityId: { $in: [...createdCustomerIds, ...createdLeadIds, ...createdProductIds, ...createdQuotationIds, ...createdFollowUpIds] } },
      ],
    });
    await IdempotencyKey.deleteMany({ key: { $regex: RUN_TAG } });
    await JobLock.deleteMany({ jobName: { $in: createdLockNames } });
    if (empId) {
      await User.deleteOne({ _id: empId });
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('serves load-balancer /health/live, /health/ready, Cache-Control headers & cache stats', async () => {
    const live = await apiRequest('/health/live');
    assert.equal(live.status, 200);
    assert.equal(live.json.data.status, 'alive');
    assert.equal(live.headers.get('cache-control'), 'no-store');

    const ready = await apiRequest('/health/ready');
    assert.equal(ready.status, 200);
    assert.equal(ready.json.data.ready, true);
    assert.equal(ready.json.data.database.pingOk, true);
    assert.equal(typeof ready.json.data.cache.hits, 'number');

    const dbTest = await apiRequest('/health/db-test');
    assert.equal(dbTest.status, 200);
    assert.equal(typeof dbTest.json.data.cache.entries, 'number');

    const vercelCors = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://quotation-management-wheat.vercel.app',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type,Authorization,Idempotency-Key',
      },
    });
    assert.equal(vercelCors.status, 204);
    assert.equal(
      vercelCors.headers.get('access-control-allow-origin'),
      'https://quotation-management-wheat.vercel.app'
    );
    assert.equal(vercelCors.headers.get('access-control-allow-credentials'), 'true');

    const localAltPortCors = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5174',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type,Authorization',
      },
    });
    assert.equal(localAltPortCors.status, 204);
    assert.equal(localAltPortCors.headers.get('access-control-allow-origin'), 'http://localhost:5174');

    const blockedCors = await fetch(`${baseUrl}/api/v1/health/live`, {
      headers: { Origin: 'https://untrusted.example.com' },
    });
    assert.equal(blockedCors.status, 403);
  });

  it('caches reference data (settings, categories, assignable users, dashboard) and invalidates on writes', async () => {
    // 1. Settings cache hit + PUT invalidation (preserve original footerNote)
    const s1 = await apiRequest('/settings', { token: adminToken });
    assert.equal(s1.status, 200);
    const originalFooter = s1.json.data.quotationConfig?.footerNote || '';
    const hitsBefore = (await apiRequest('/health/ready')).json.data.cache.hits;

    const s2 = await apiRequest('/settings', { token: adminToken });
    assert.equal(s2.status, 200);
    const hitsAfter = (await apiRequest('/health/ready')).json.data.cache.hits;
    assert.ok(hitsAfter > hitsBefore);

    try {
      const updatedNote = `Hardening Note ${RUN_TAG}`;
      const putRes = await apiRequest('/settings', {
        method: 'PUT',
        token: adminToken,
        body: { quotationConfig: { footerNote: updatedNote } },
      });
      assert.equal(putRes.status, 200);

      const s3 = await apiRequest('/settings', { token: adminToken });
      assert.equal(s3.json.data.quotationConfig.footerNote, updatedNote);
    } finally {
      await apiRequest('/settings', {
        method: 'PUT',
        token: adminToken,
        body: { quotationConfig: { footerNote: originalFooter } },
      });
    }

    // 2. Categories cache + invalidation when a new category product is created
    const uniqueCat = `Hardening-Cat-${RUN_TAG}`;
    const cats1 = await apiRequest('/products/categories', { token: adminToken });
    assert.equal(cats1.status, 200);
    assert.ok(!cats1.json.data.includes(uniqueCat));

    const prodCreate = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      body: {
        productName: `Hardening Hydraulic Press ${RUN_TAG}`,
        productCode: `HRD-PR-${RUN_TAG}`,
        category: uniqueCat,
        unit: 'Nos',
        unitPrice: 50000,
        gstRate: 18,
      },
    });
    assert.equal(prodCreate.status, 201);
    createdProductIds.push(prodCreate.json.data._id);

    const cats2 = await apiRequest('/products/categories', { token: adminToken });
    assert.equal(cats2.status, 200);
    assert.ok(cats2.json.data.includes(uniqueCat));

    // 3. Assignable users cache + status toggle invalidation
    const u1 = await apiRequest('/users/assignable', { token: adminToken });
    assert.equal(u1.status, 200);
    assert.ok(u1.json.data.some((u) => u._id === empId));

    await apiRequest(`/users/${empId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    const u2 = await apiRequest('/users/assignable', { token: adminToken });
    assert.ok(!u2.json.data.some((u) => u._id === empId));

    await apiRequest(`/users/${empId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: true },
    });
    const u3 = await apiRequest('/users/assignable', { token: adminToken });
    assert.ok(u3.json.data.some((u) => u._id === empId));

    // 4. Dashboard summary cache hits increment on repeat call
    await apiRequest('/dashboard/summary', { token: empToken });
    const dHitsBefore = (await apiRequest('/health/ready')).json.data.cache.hits;
    const d2 = await apiRequest('/dashboard/summary', { token: empToken });
    assert.equal(d2.status, 200);
    const dHitsAfter = (await apiRequest('/health/ready')).json.data.cache.hits;
    assert.ok(dHitsAfter > dHitsBefore);
  });

  it('prevents duplicate Customers (GSTIN & normalized name+mobile) and duplicate Active Leads unless allowDuplicate=true', async () => {
    const custCompany = `Hardening Forgings ${RUN_TAG} Pvt Ltd`;
    const custCreate = await apiRequest('/customers', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: custCompany,
        contactPersonName: 'Kiran Rao',
        mobile: '9822112233',
        email: `kiran.${RUN_TAG.toLowerCase()}@example.com`,
        businessDetails: { gstin: UNIQUE_GSTIN },
      },
    });
    assert.equal(custCreate.status, 201);
    createdCustomerIds.push(custCreate.json.data._id);

    // Same GSTIN rejected
    const dupGstin = await apiRequest('/customers', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: `Another Company ${RUN_TAG}`,
        contactPersonName: 'Another Person',
        mobile: '9822119999',
        businessDetails: { gstin: UNIQUE_GSTIN },
      },
    });
    assert.equal(dupGstin.status, 409);
    assert.equal(dupGstin.json.code, 'CUSTOMER_ALREADY_EXISTS');

    // Same normalized companyName + mobile (with +91 spacing & different casing) rejected
    const dupMobileName = await apiRequest('/customers', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: `  ${custCompany.toUpperCase()}  `,
        contactPersonName: 'Branch Manager',
        mobile: '+91 9822112233',
      },
    });
    assert.equal(dupMobileName.status, 409);
    assert.equal(dupMobileName.json.code, 'CUSTOMER_ALREADY_EXISTS');

    // Explicit allowDuplicate: true allows creating sister branch with different/no GSTIN
    const allowedBranch = await apiRequest('/customers', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: custCompany,
        contactPersonName: 'Branch Two',
        mobile: '9822112233',
        allowDuplicate: true,
      },
    });
    assert.equal(allowedBranch.status, 201);
    createdCustomerIds.push(allowedBranch.json.data._id);

    // Duplicate Active Lead guard + allowDuplicate escape hatch
    const leadCompany = `Hardening Prospect ${RUN_TAG} LLP`;
    const lead1 = await apiRequest('/leads', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: leadCompany,
        contactPersonName: 'Meera Desai',
        mobile: '9811223344',
        source: 'Website',
      },
    });
    assert.equal(lead1.status, 201);
    createdLeadIds.push(lead1.json.data._id);

    const dupLead = await apiRequest('/leads', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: ` ${leadCompany.toLowerCase()} `,
        contactPersonName: 'Meera Desai',
        mobile: '+91-9811223344',
        source: 'Referral',
      },
    });
    assert.equal(dupLead.status, 409);
    assert.equal(dupLead.json.code, 'LEAD_ALREADY_EXISTS');

    const leadAllowed = await apiRequest('/leads', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: leadCompany,
        contactPersonName: 'Meera Second Inquiry',
        mobile: '9811223344',
        allowDuplicate: true,
      },
    });
    assert.equal(leadAllowed.status, 201);
    createdLeadIds.push(leadAllowed.json.data._id);
  });

  it('enforces Idempotency-Key replay and rejects mismatched payload reuse with 409', async () => {
    const idemKey = `idem-prod-${RUN_TAG}`;
    usedIdempotencyKeys.push(idemKey);

    const payload = {
      productName: `Idempotent CNC Spindle ${RUN_TAG}`,
      productCode: `HRD-IDEM-${RUN_TAG}`,
      category: 'Spindles',
      unit: 'Nos',
      unitPrice: 82000,
      gstRate: 18,
    };

    const res1 = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      headers: { 'Idempotency-Key': idemKey },
      body: payload,
    });
    assert.equal(res1.status, 201);
    createdProductIds.push(res1.json.data._id);

    const res2 = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      headers: { 'Idempotency-Key': idemKey },
      body: payload,
    });
    assert.equal(res2.status, 201);
    assert.equal(res2.headers.get('x-idempotent-replay'), 'true');
    assert.equal(res2.json.data._id, res1.json.data._id);

    const dbCount = await Product.countDocuments({ productCode: payload.productCode });
    assert.equal(dbCount, 1);

    const mismatch = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      headers: { 'Idempotency-Key': idemKey },
      body: { ...payload, unitPrice: 99000 },
    });
    assert.equal(mismatch.status, 409);
    assert.equal(mismatch.json.code, 'IDEMPOTENCY_KEY_CONFLICT');
  });

  it('prevents concurrent race duplicates on Lead Conversion, Quotation Revision, and Follow-up Recording, and verifies Reports & PDF cache', async () => {
    // 1. Concurrent Lead Conversion race
    const raceLead = await apiRequest('/leads', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: `Race Convert Lead ${RUN_TAG}`,
        contactPersonName: 'Vikram Seth',
        mobile: '9988776655',
      },
    });
    assert.equal(raceLead.status, 201);
    const raceLeadId = raceLead.json.data._id;
    createdLeadIds.push(raceLeadId);

    const [convA, convB] = await Promise.all([
      apiRequest(`/leads/${raceLeadId}/convert`, { method: 'POST', token: empToken, body: {} }),
      apiRequest(`/leads/${raceLeadId}/convert`, { method: 'POST', token: empToken, body: {} }),
    ]);

    const convStatuses = [convA.status, convB.status].sort();
    assert.deepEqual(convStatuses, [201, 409]);

    const convertedCustomerCount = await Customer.countDocuments({ sourceLeadId: raceLeadId });
    assert.equal(convertedCustomerCount, 1);
    const winningConv = convA.status === 201 ? convA : convB;
    const customerId = winningConv.json.data.customer._id;
    createdCustomerIds.push(customerId);

    // 2. Concurrent Quotation Revision race
    const prodId = createdProductIds[0];
    const q0Res = await apiRequest('/quotations', {
      method: 'POST',
      token: empToken,
      body: {
        customerId,
        status: 'Sent',
        items: [{ productId: prodId, quantity: 2, unitPrice: 45000 }],
      },
    });
    assert.equal(q0Res.status, 201);
    const q0Id = q0Res.json.data._id;
    createdQuotationIds.push(q0Id);

    const [revA, revB] = await Promise.all([
      apiRequest(`/quotations/${q0Id}/revise`, {
        method: 'POST',
        token: empToken,
        body: { status: 'Sent', items: [{ productId: prodId, quantity: 2, unitPrice: 43000 }] },
      }),
      apiRequest(`/quotations/${q0Id}/revise`, {
        method: 'POST',
        token: empToken,
        body: { status: 'Sent', items: [{ productId: prodId, quantity: 2, unitPrice: 43000 }] },
      }),
    ]);

    const revSuccesses = [revA, revB].filter((r) => r.status === 201);
    const revFailures = [revA, revB].filter((r) => r.status >= 400);
    assert.equal(revSuccesses.length, 1);
    assert.equal(revFailures.length, 1);
    const q1Id = revSuccesses[0].json.data._id;
    createdQuotationIds.push(q1Id);

    const revCountInGroup = await Quotation.countDocuments({
      quotationGroupId: q0Res.json.data.quotationGroupId,
    });
    assert.equal(revCountInGroup, 2); // strictly R0 + R1

    // 3. Duplicate same-day Follow-up guard + Concurrent outcome recording race
    const fuBody = {
      customerId,
      quotationId: q1Id,
      scheduledDate: addDays(new Date(), 2).toISOString(),
      purpose: `Confirm technical drawing ${RUN_TAG}`,
    };
    const fu1 = await apiRequest('/follow-ups', { method: 'POST', token: empToken, body: fuBody });
    assert.equal(fu1.status, 201);
    const fuId = fu1.json.data._id;
    createdFollowUpIds.push(fuId);

    const dupFu = await apiRequest('/follow-ups', { method: 'POST', token: empToken, body: fuBody });
    assert.equal(dupFu.status, 409);
    assert.equal(dupFu.json.code, 'FOLLOWUP_ALREADY_SCHEDULED');

    const [recA, recB] = await Promise.all([
      apiRequest(`/follow-ups/${fuId}/record`, {
        method: 'PATCH',
        token: empToken,
        body: { communicationNotes: 'First outcome submit', customerResponse: 'Agreed' },
      }),
      apiRequest(`/follow-ups/${fuId}/record`, {
        method: 'PATCH',
        token: empToken,
        body: { communicationNotes: 'Duplicate click submit', customerResponse: 'Agreed' },
      }),
    ]);
    const recSuccesses = [recA, recB].filter((r) => r.status === 200);
    const recFailures = [recA, recB].filter((r) => r.status === 400 || r.status === 409);
    assert.equal(recSuccesses.length, 1);
    assert.equal(recFailures.length, 1);

    // 4. Reports ObjectId filtering (?assignedTo= and ?customerId=) returns accurate non-zero data
    const qReport = await apiRequest(
      `/reports/quotations?assignedTo=${empId}&customerId=${customerId}`,
      { token: adminToken }
    );
    assert.equal(qReport.status, 200);
    assert.equal(qReport.json.data.summary.totalQuotations, 2);

    const fuReport = await apiRequest(
      `/reports/follow-ups?assignedTo=${empId}&customerId=${customerId}`,
      { token: adminToken }
    );
    assert.equal(fuReport.status, 200);
    assert.equal(fuReport.json.data.summary.completedCount, 1);

    const empReport = await apiRequest(`/reports/employees?assignedTo=${empId}`, {
      token: adminToken,
    });
    assert.equal(empReport.status, 200);
    assert.equal(empReport.json.data.employees.length, 1);
    assert.equal(empReport.json.data.employees[0].quotationsCreated, 2);
    assert.equal(empReport.json.data.employees[0].completedFollowUps, 1);

    // 5. PDF buffer cache hits on unchanged quotation
    const pdf1 = await apiRequest(`/quotations/${q1Id}/pdf`, { token: empToken });
    assert.equal(pdf1.status, 200);
    assert.equal(pdf1.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    const pdfHitsBefore = (await apiRequest('/health/ready')).json.data.cache.hits;
    const pdf2 = await apiRequest(`/quotations/${q1Id}/pdf`, { token: empToken });
    assert.equal(pdf2.status, 200);
    assert.equal(pdf2.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    const pdfHitsAfter = (await apiRequest('/health/ready')).json.data.cache.hits;
    assert.ok(pdfHitsAfter > pdfHitsBefore);
  });

  it('enforces distributed MongoDB cron JobLock mutual exclusion across simulated workers', async () => {
    const lockName = `test-lock-${RUN_TAG}`;
    createdLockNames.push(lockName);

    const lock1 = await acquireJobLock(lockName, 60000);
    assert.equal(lock1.acquired, true);
    assert.ok(lock1.ownerId);

    // Second worker cannot steal active lease
    const lock2 = await acquireJobLock(lockName, 60000);
    assert.equal(lock2.acquired, false);

    // Releasing permits another worker to acquire
    await releaseJobLock(lockName, lock1.ownerId);
    const lock3 = await acquireJobLock(lockName, 60000);
    assert.equal(lock3.acquired, true);
    await releaseJobLock(lockName, lock3.ownerId);

    // runWithJobLock runs once while parallel attempt is skipped
    let runs = 0;
    const workLock = `test-work-lock-${RUN_TAG}`;
    createdLockNames.push(workLock);

    const [r1, r2] = await Promise.all([
      runWithJobLock(
        workLock,
        async () => {
          runs += 1;
          await new Promise((resolve) => setTimeout(resolve, 60));
          return { processed: true };
        },
        { leaseMs: 10000, cooldownMs: 5000 }
      ),
      runWithJobLock(
        workLock,
        async () => {
          runs += 1;
          return { processed: true };
        },
        { leaseMs: 10000, cooldownMs: 5000 }
      ),
    ]);

    assert.equal(runs, 1);
    assert.equal([r1, r2].filter((x) => x.skipped).length, 1);
    assert.equal([r1, r2].filter((x) => x.processed).length, 1);
  });
});
