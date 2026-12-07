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
const { seedInitialAdmin } = require('../../src/seeders/adminSeeder');
const { seedCompanySettings } = require('../../src/seeders/settingsSeeder');
const { closePdfBrowser } = require('../../src/services/pdf.service');
const { addDays } = require('../../src/utils/dateHelper');

const AUDIT_EMP_EMAIL = 'audit.emp.test@mechtech.local';
const AUDIT_EMP_PASS = 'AuditEmp@123';
const AUDIT_EMP_NEW_PASS = 'AuditEmp@456';

let server;
let baseUrl;
let adminToken;
let adminId;
let empId;
let empToken;
let custAId;
let custBId;
let prodId;
let quoteR0Id;
let quoteR1Id;
let quoteR2Id;
let followUpId;
let notifId;

const apiRequest = async (routePath, { method = 'GET', token = null, body = null } = {}) => {
  const headers = {};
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
      contentType,
      disposition: response.headers.get('content-disposition'),
      buffer: Buffer.from(arr),
    };
  }

  const json = await response.json();
  return { status: response.status, contentType, json };
};

describe('Full API Edge-Case, Security & Endpoint Coverage Audit', () => {
  before(async () => {
    validateEnv();
    await connectDB();
    await seedInitialAdmin();
    await seedCompanySettings();
    await User.deleteOne({ email: AUDIT_EMP_EMAIL });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await closePdfBrowser();
    await Notification.deleteMany({
      $or: [{ recipientId: empId }, { relatedId: { $in: [followUpId, quoteR2Id].filter(Boolean) } }],
    });
    await FollowUp.deleteMany({
      $or: [
        { _id: followUpId },
        { quotationId: { $in: [quoteR0Id, quoteR1Id, quoteR2Id].filter(Boolean) } },
      ],
    });
    await Quotation.deleteMany({
      _id: { $in: [quoteR0Id, quoteR1Id, quoteR2Id].filter(Boolean) },
    });
    await Product.deleteMany({ _id: { $in: [prodId].filter(Boolean) } });
    await Customer.deleteMany({ _id: { $in: [custAId, custBId].filter(Boolean) } });
    await ActivityLog.deleteMany({
      $or: [
        { actorId: empId },
        { entityRef: AUDIT_EMP_EMAIL },
        { entityId: { $in: [custAId, custBId, prodId, quoteR0Id, quoteR1Id, quoteR2Id, followUpId].filter(Boolean) } },
      ],
    });
    await User.deleteOne({ email: AUDIT_EMP_EMAIL });

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('verifies health & DB diagnostics endpoints and 404 route handling', async () => {
    const rootRes = await fetch(baseUrl);
    assert.equal(rootRes.status, 200);

    const healthRes = await apiRequest('/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json.data.database.pingOk, true);
    assert.ok(healthRes.json.data.registeredModels.length >= 11);

    const dbTestRes = await apiRequest('/health/db-test');
    assert.equal(dbTestRes.status, 200);
    assert.ok(dbTestRes.json.data.modelsCount >= 11);

    const notFoundRes = await apiRequest('/does-not-exist');
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.json.code, 'ROUTE_NOT_FOUND');
  });

  it('validates Auth security: wrong password, refresh reuse revocation, password change & user lifecycle guards', async () => {
    const badLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: env.seed.adminEmail, password: 'WrongPassword!' },
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: env.seed.adminEmail, password: env.seed.adminPassword },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.json.data.accessToken;
    adminId = adminLogin.json.data.user._id;

    // Protect last active admin from self-deactivation & self-role change
    const selfDeactivate = await apiRequest(`/users/${adminId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(selfDeactivate.status, 400);

    const selfDemote = await apiRequest(`/users/${adminId}`, {
      method: 'PUT',
      token: adminToken,
      body: { role: 'employee' },
    });
    assert.equal(selfDemote.status, 400);

    // Protect admin permissions from mutation
    const adminPermEdit = await apiRequest(`/users/${adminId}/permissions`, {
      method: 'PATCH',
      token: adminToken,
      body: { permissions: { users: { manage: false } } },
    });
    assert.equal(adminPermEdit.status, 400);

    // Create employee, verify duplicate email 409, GET /users/:id, PUT /users/:id
    const empCreate = await apiRequest('/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Audit Test Employee',
        email: AUDIT_EMP_EMAIL,
        phone: '9800001122',
        designation: 'Sales Rep',
        password: AUDIT_EMP_PASS,
        role: 'employee',
        permissions: {
          customers: { view: true, viewAll: false, create: true, edit: true },
          quotations: {
            view: true,
            viewAll: false,
            create: true,
            edit: true,
            revise: true,
            changeStatus: true,
            downloadPdf: true,
          },
          followUps: { view: true, viewAll: false, create: true, recordOutcome: true, reschedule: true },
          reports: { view: true, viewAll: false },
        },
      },
    });
    assert.equal(empCreate.status, 201);
    empId = empCreate.json.data._id;

    const dupEmp = await apiRequest('/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Duplicate',
        email: AUDIT_EMP_EMAIL,
        password: AUDIT_EMP_PASS,
      },
    });
    assert.equal(dupEmp.status, 409);

    const usersList = await apiRequest('/users?search=Audit&role=employee&isActive=true', {
      token: adminToken,
    });
    assert.equal(usersList.status, 200);
    assert.equal(usersList.json.data.length, 1);

    const userDetail = await apiRequest(`/users/${empId}`, { token: adminToken });
    assert.equal(userDetail.status, 200);

    const userUpdate = await apiRequest(`/users/${empId}`, {
      method: 'PUT',
      token: adminToken,
      body: { designation: 'Senior Sales Rep' },
    });
    assert.equal(userUpdate.status, 200);
    assert.equal(userUpdate.json.data.designation, 'Senior Sales Rep');

    // Employee logs in, tests refresh token reuse detection, and changes own password
    const empLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: AUDIT_EMP_EMAIL, password: AUDIT_EMP_PASS },
    });
    assert.equal(empLogin.status, 200);
    const oldRefresh = empLogin.json.data.refreshToken;

    const rotated = await apiRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: oldRefresh },
    });
    assert.equal(rotated.status, 200);
    empToken = rotated.json.data.accessToken;

    // Reusing rotated-out refresh token must fail cleanly (401)
    const reused = await apiRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: oldRefresh },
    });
    assert.equal(reused.status, 401);
    assert.equal(reused.json.code, 'REFRESH_TOKEN_REVOKED');

    // Wrong current password rejected
    const badChange = await apiRequest('/auth/change-password', {
      method: 'PATCH',
      token: empToken,
      body: {
        currentPassword: 'WrongCurrentPassword',
        newPassword: AUDIT_EMP_NEW_PASS,
        confirmPassword: AUDIT_EMP_NEW_PASS,
      },
    });
    assert.equal(badChange.status, 400);

    // Valid password change succeeds and authenticates with new password
    const goodChange = await apiRequest('/auth/change-password', {
      method: 'PATCH',
      token: empToken,
      body: {
        currentPassword: AUDIT_EMP_PASS,
        newPassword: AUDIT_EMP_NEW_PASS,
        confirmPassword: AUDIT_EMP_NEW_PASS,
      },
    });
    assert.equal(goodChange.status, 200);
    empToken = goodChange.json.data.accessToken;

    const reloginNew = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: AUDIT_EMP_EMAIL, password: AUDIT_EMP_NEW_PASS },
    });
    assert.equal(reloginNew.status, 200);
    empToken = reloginNew.json.data.accessToken;
  });

  it('rejects invalid file uploads and malformed ObjectId parameters cleanly', async () => {
    const form = new FormData();
    form.append('logo', new Blob(['plain text not image'], { type: 'text/plain' }), 'malicious.txt');
    const badUpload = await apiRequest('/settings/logo', {
      method: 'POST',
      token: adminToken,
      body: form,
    });
    assert.equal(badUpload.status, 400);
    assert.equal(badUpload.json.code, 'INVALID_FILE_TYPE');

    const badUserId = await apiRequest('/users/not-an-object-id', { token: adminToken });
    assert.equal(badUserId.status, 400);
    assert.equal(badUserId.json.code, 'VALIDATION_ERROR');
  });

  it('tests multi-revision quotation chain (R0 -> R1 -> R2), inline PDF, follow-up mismatch, and query security', async () => {
    // Employee creates Customer A; Admin creates Customer B
    const cA = await apiRequest('/customers', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: 'Audit Alpha Mfg',
        contactPersonName: 'Arjun',
        mobile: '9811111111',
        address: { city: 'Pune', state: 'Maharashtra' },
      },
    });
    assert.equal(cA.status, 201);
    custAId = cA.json.data._id;

    const cB = await apiRequest('/customers', {
      method: 'POST',
      token: adminToken,
      body: {
        companyName: 'Audit Beta Infra',
        contactPersonName: 'Bhavin',
        mobile: '9822222222',
      },
    });
    assert.equal(cB.status, 201);
    custBId = cB.json.data._id;

    // Product create + duplicate code 409 + status toggle
    const pRes = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      body: {
        productName: 'Audit Gear Lathe',
        productCode: 'AUDIT-LATHE-01',
        category: 'Lathes',
        unitPrice: 150000,
        gstRate: 18,
      },
    });
    assert.equal(pRes.status, 201);
    prodId = pRes.json.data._id;

    const dupProd = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      body: {
        productName: 'Dup',
        productCode: 'AUDIT-LATHE-01',
        unitPrice: 1000,
      },
    });
    assert.equal(dupProd.status, 409);

    const toggleProd = await apiRequest(`/products/${prodId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(toggleProd.status, 200);

    // Employee creates R0 quotation (IGST + custom line item + product item)
    const q0Res = await apiRequest('/quotations', {
      method: 'POST',
      token: empToken,
      body: {
        customerId: custAId,
        status: 'Sent',
        taxType: 'IGST',
        items: [
          { productId: prodId, quantity: 1 },
          { productName: 'Custom Tooling Kit', quantity: 2, unitPrice: 5000, gstRate: 18 },
        ],
      },
    });
    assert.equal(q0Res.status, 201);
    quoteR0Id = q0Res.json.data._id;

    // Revise R0 -> R1 -> R2
    const q1Res = await apiRequest(`/quotations/${quoteR0Id}/revise`, {
      method: 'POST',
      token: empToken,
      body: {
        status: 'Sent',
        revisionNotes: 'R1 price adjustment',
        items: [{ productId: prodId, quantity: 1, unitPrice: 145000 }],
      },
    });
    assert.equal(q1Res.status, 201);
    quoteR1Id = q1Res.json.data._id;

    // Direct Won status on /revise rejected (must start Draft/Sent then transition via /status)
    const invalidReviseStatus = await apiRequest(`/quotations/${quoteR1Id}/revise`, {
      method: 'POST',
      token: empToken,
      body: {
        status: 'Won',
        items: [{ productId: prodId, quantity: 1, unitPrice: 140000 }],
      },
    });
    assert.equal(invalidReviseStatus.status, 400);

    const q2Res = await apiRequest(`/quotations/${quoteR1Id}/revise`, {
      method: 'POST',
      token: empToken,
      body: {
        status: 'Sent',
        revisionNotes: 'R2 final revised quote',
        items: [{ productId: prodId, quantity: 1, unitPrice: 140000 }],
      },
    });
    assert.equal(q2Res.status, 201);
    quoteR2Id = q2Res.json.data._id;
    assert.equal(q2Res.json.data.revisionNumber, 2);

    const wonRes = await apiRequest(`/quotations/${quoteR2Id}/status`, {
      method: 'PATCH',
      token: empToken,
      body: { status: 'Won', remarks: 'Client issued signed PO' },
    });
    assert.equal(wonRes.status, 200);
    assert.equal(wonRes.json.data.status, 'Won');

    // Query latestOnly=true returns only R2 for this group
    const latestList = await apiRequest(`/quotations?customerId=${custAId}&latestOnly=true`, {
      token: empToken,
    });
    assert.equal(latestList.status, 200);
    assert.equal(latestList.json.data.length, 1);
    assert.equal(latestList.json.data[0]._id, quoteR2Id);

    // Inline PDF preview
    const pdfInline = await apiRequest(`/quotations/${quoteR2Id}/pdf?inline=true`, {
      token: empToken,
    });
    assert.equal(pdfInline.status, 200);
    assert.ok(pdfInline.disposition.startsWith('inline;'));
    assert.equal(pdfInline.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // Follow-up mismatch (Customer B + Customer A's quotation) rejected
    const mismatchFu = await apiRequest('/follow-ups', {
      method: 'POST',
      token: adminToken,
      body: {
        customerId: custBId,
        quotationId: quoteR2Id,
        scheduledDate: addDays(new Date(), 1).toISOString(),
        purpose: 'Invalid mismatch test',
      },
    });
    assert.equal(mismatchFu.status, 400);
    assert.equal(mismatchFu.json.code, 'CUSTOMER_QUOTATION_MISMATCH');

    // Valid follow-up scheduled & completed
    const fuRes = await apiRequest('/follow-ups', {
      method: 'POST',
      token: empToken,
      body: {
        customerId: custAId,
        quotationId: quoteR2Id,
        scheduledDate: new Date().toISOString(),
        purpose: 'Collect PO copy from client',
      },
    });
    assert.equal(fuRes.status, 201);
    followUpId = fuRes.json.data._id;

    // Customer history endpoints reflect real quotation & follow-up records
    const custQuotes = await apiRequest(`/customers/${custAId}/quotations`, { token: empToken });
    assert.equal(custQuotes.status, 200);
    assert.equal(custQuotes.json.data.length, 3);

    const custFollowUps = await apiRequest(`/customers/${custAId}/follow-ups`, { token: empToken });
    assert.equal(custFollowUps.status, 200);
    assert.equal(custFollowUps.json.data.length, 1);

    // List follow-ups with bucket & customer name search
    const fuSearch = await apiRequest('/follow-ups?bucket=today&search=Audit%20Alpha', {
      token: empToken,
    });
    assert.equal(fuSearch.status, 200);
    assert.equal(fuSearch.json.data.length, 1);

    // Record outcome & verify closed follow-up cannot be re-recorded or rescheduled
    const recRes = await apiRequest(`/follow-ups/${followUpId}/record`, {
      method: 'PATCH',
      token: empToken,
      body: {
        communicationNotes: 'Received PO',
        customerResponse: 'PO confirmed',
      },
    });
    assert.equal(recRes.status, 200);

    const reRecord = await apiRequest(`/follow-ups/${followUpId}/record`, {
      method: 'PATCH',
      token: empToken,
      body: { communicationNotes: 'Retry', customerResponse: 'Retry' },
    });
    assert.equal(reRecord.status, 400);
    assert.equal(reRecord.json.code, 'FOLLOWUP_ALREADY_CLOSED');

    const reResched = await apiRequest(`/follow-ups/${followUpId}/reschedule`, {
      method: 'PATCH',
      token: empToken,
      body: { newDate: addDays(new Date(), 3).toISOString() },
    });
    assert.equal(reResched.status, 400);
    assert.equal(reResched.json.code, 'FOLLOWUP_ALREADY_CLOSED');

    // Create a notification for employee & mark single notification read
    const createdNotif = await Notification.create({
      recipientId: empId,
      type: 'SYSTEM',
      title: 'Audit Notification',
      message: 'Test read endpoint',
    });
    notifId = createdNotif._id;

    const markSingle = await apiRequest(`/notifications/${notifId}/read`, {
      method: 'PATCH',
      token: empToken,
    });
    assert.equal(markSingle.status, 200);
    assert.equal(markSingle.json.data.isRead, true);

    // Employee scoped dashboard vs Admin dashboard
    const empDash = await apiRequest('/dashboard/summary', { token: empToken });
    assert.equal(empDash.status, 200);
    assert.equal(empDash.json.data.employeeActivityOverview.length, 0);

    // Employee without activityLogs.view blocked from /activity-logs
    const deniedLogs = await apiRequest('/activity-logs', { token: empToken });
    assert.equal(deniedLogs.status, 403);

    // NoSQL query-object injection blocked by Joi on reports
    const injectionAttempt = await apiRequest('/reports/quotations?assignedTo[$ne]=null', {
      token: adminToken,
    });
    assert.equal(injectionAttempt.status, 400);
    assert.equal(injectionAttempt.json.code, 'VALIDATION_ERROR');
  });
});
