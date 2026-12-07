const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../../src/app');
const { env, validateEnv } = require('../../src/config/env');
const { connectDB, disconnectDB } = require('../../src/config/db');
const User = require('../../src/models/User.model');
const CompanySettings = require('../../src/models/CompanySettings.model');
const ActivityLog = require('../../src/models/ActivityLog.model');
const { seedInitialAdmin } = require('../../src/seeders/adminSeeder');
const { seedCompanySettings } = require('../../src/seeders/settingsSeeder');
const { removeStoredFile } = require('../../src/services/storage.service');

const TEST_EMP_EMAIL = 'phase2.emp.test@mechtech.local';
const TEST_EMP_PASSWORD = 'EmpPassword@123';

let server;
let baseUrl;
let adminToken;
let adminRefreshToken;
let empId;
let empToken;
let originalTagline = '';
let originalLogoUrl = '';

const apiRequest = async (path, { method = 'GET', token = null, body = null } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

  const json = await response.json();
  return { status: response.status, json };
};

describe('Phase 2 Integration: Auth, RBAC, User Management & Company Settings', () => {
  before(async () => {
    validateEnv();
    await connectDB();
    await seedInitialAdmin();
    const { settings } = await seedCompanySettings();
    originalTagline = settings.tagline || '';
    originalLogoUrl = settings.logoUrl || '';

    await User.deleteOne({ email: TEST_EMP_EMAIL });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await User.deleteOne({ email: TEST_EMP_EMAIL });
    await ActivityLog.deleteMany({ entityRef: TEST_EMP_EMAIL });
    await CompanySettings.updateOne(
      { singletonKey: 'DEFAULT' },
      { $set: { tagline: originalTagline, logoUrl: originalLogoUrl } }
    );

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('blocks unauthenticated access to protected endpoints', async () => {
    const res = await apiRequest('/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.json.code, 'AUTH_TOKEN_MISSING');
  });

  it('logs in admin, checks /auth/me, and rotates refresh tokens', async () => {
    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: env.seed.adminEmail, password: env.seed.adminPassword },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.json.data.accessToken);
    assert.ok(loginRes.json.data.refreshToken);

    adminToken = loginRes.json.data.accessToken;
    adminRefreshToken = loginRes.json.data.refreshToken;

    const meRes = await apiRequest('/auth/me', { token: adminToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.data.user.role, 'admin');

    const refreshRes = await apiRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: adminRefreshToken },
    });
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.json.data.accessToken);
    adminToken = refreshRes.json.data.accessToken;
    adminRefreshToken = refreshRes.json.data.refreshToken;
  });

  it('creates an employee with granular permissions and enforces RBAC boundaries', async () => {
    const createRes = await apiRequest('/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Phase2 Test Employee',
        email: TEST_EMP_EMAIL,
        phone: '9876543210',
        designation: 'Sales Engineer',
        password: TEST_EMP_PASSWORD,
        role: 'employee',
        permissions: {
          products: { view: true, create: false, edit: false },
          quotations: { viewAll: false, create: true },
        },
      },
    });
    assert.equal(createRes.status, 201);
    empId = createRes.json.data._id;

    const empLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: TEST_EMP_EMAIL, password: TEST_EMP_PASSWORD },
    });
    assert.equal(empLogin.status, 200);
    empToken = empLogin.json.data.accessToken;

    const deniedUsers = await apiRequest('/users', { token: empToken });
    assert.equal(deniedUsers.status, 403);

    const deniedSettingsPut = await apiRequest('/settings', {
      method: 'PUT',
      token: empToken,
      body: { tagline: 'Blocked Employee Update' },
    });
    assert.equal(deniedSettingsPut.status, 403);

    const allowedAssignable = await apiRequest('/users/assignable', { token: empToken });
    assert.equal(allowedAssignable.status, 200);
    assert.ok(Array.isArray(allowedAssignable.json.data));

    const allowedSettingsGet = await apiRequest('/settings', { token: empToken });
    assert.equal(allowedSettingsGet.status, 200);
  });

  it('updates employee granular permissions and immediately locks out deactivated accounts', async () => {
    const permRes = await apiRequest(`/users/${empId}/permissions`, {
      method: 'PATCH',
      token: adminToken,
      body: { permissions: { products: { create: true } } },
    });
    assert.equal(permRes.status, 200);
    assert.equal(permRes.json.data.permissions.products.create, true);
    assert.equal(permRes.json.data.permissions.products.view, true);

    const deactivateRes = await apiRequest(`/users/${empId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.json.data.isActive, false);

    const blockedMe = await apiRequest('/auth/me', { token: empToken });
    assert.equal(blockedMe.status, 403);
    assert.equal(blockedMe.json.code, 'ACCOUNT_DEACTIVATED');
  });

  it('updates company settings, uploads company logo, serves static asset, and logs out admin', async () => {
    const settingsUpdate = await apiRequest('/settings', {
      method: 'PUT',
      token: adminToken,
      body: { tagline: 'Precision Engineering Solutions' },
    });
    assert.equal(settingsUpdate.status, 200);
    assert.equal(settingsUpdate.json.data.tagline, 'Precision Engineering Solutions');

    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const form = new FormData();
    form.append('logo', new Blob([pngBytes], { type: 'image/png' }), 'test-logo.png');

    const logoRes = await apiRequest('/settings/logo', {
      method: 'POST',
      token: adminToken,
      body: form,
    });
    assert.equal(logoRes.status, 200);
    assert.ok(logoRes.json.data.logoUrl.startsWith('/uploads/company/'));

    const staticAssetRes = await fetch(`${baseUrl}${logoRes.json.data.logoUrl}`);
    assert.equal(staticAssetRes.status, 200);
    assert.equal(staticAssetRes.headers.get('cross-origin-resource-policy'), 'cross-origin');

    await removeStoredFile(logoRes.json.data.logoUrl);

    const logoutRes = await apiRequest('/auth/logout', {
      method: 'POST',
      token: adminToken,
      body: { refreshToken: adminRefreshToken },
    });
    assert.equal(logoutRes.status, 200);
  });
});

