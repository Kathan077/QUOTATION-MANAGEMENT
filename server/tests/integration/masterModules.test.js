const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const app = require('../../src/app');
const { env, validateEnv } = require('../../src/config/env');
const { connectDB, disconnectDB } = require('../../src/config/db');
const User = require('../../src/models/User.model');
const Customer = require('../../src/models/Customer.model');
const Lead = require('../../src/models/Lead.model');
const Product = require('../../src/models/Product.model');
const Notification = require('../../src/models/Notification.model');
const ActivityLog = require('../../src/models/ActivityLog.model');
const { seedInitialAdmin } = require('../../src/seeders/adminSeeder');
const { seedCompanySettings } = require('../../src/seeders/settingsSeeder');
const { UPLOADS_ROOT } = require('../../src/utils/fileHelper');

const TEST_EMP_EMAIL = 'phase3.sales.test@mechtech.local';
const TEST_EMP_PASS = 'Phase3Test@123';

let server;
let baseUrl;
let adminToken;
let empToken;
let empId;
const createdCustomerIds = [];
const createdLeadIds = [];
const createdProductIds = [];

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

  const json = await response.json();
  return { status: response.status, json };
};

describe('Phase 3 Integration: Customers, Leads & Products Modules', () => {
  before(async () => {
    validateEnv();
    await connectDB();
    await seedInitialAdmin();
    await seedCompanySettings();

    await User.deleteOne({ email: TEST_EMP_EMAIL });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    // Login as Admin
    const adminLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: env.seed.adminEmail, password: env.seed.adminPassword },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.json.data.accessToken;

    // Create test employee with scoped customers/leads access and read-only product access
    const empCreate = await apiRequest('/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Phase3 Sales Exec',
        email: TEST_EMP_EMAIL,
        phone: '9876500001',
        designation: 'Sales Executive',
        password: TEST_EMP_PASS,
        role: 'employee',
        permissions: {
          customers: { view: true, viewAll: false, create: true, edit: true },
          leads: { view: true, viewAll: false, create: true, edit: true, assign: false, convert: true },
          products: { view: true, create: false, edit: false },
        },
      },
    });
    assert.equal(empCreate.status, 201);
    empId = empCreate.json.data._id;

    const empLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: TEST_EMP_EMAIL, password: TEST_EMP_PASS },
    });
    assert.equal(empLogin.status, 200);
    empToken = empLogin.json.data.accessToken;
  });

  after(async () => {
    // Clean up any leftover product files from created test products
    const testProducts = await Product.find({ _id: { $in: createdProductIds } }).lean();
    for (const prod of testProducts) {
      for (const img of prod.images || []) {
        if (img.url?.startsWith('/uploads/')) {
          const fullPath = path.resolve(UPLOADS_ROOT, img.url.replace(/^\/uploads\//, ''));
          await fs.promises.unlink(fullPath).catch(() => {});
        }
      }
    }

    await Product.deleteMany({ _id: { $in: createdProductIds } });
    await Lead.deleteMany({ _id: { $in: createdLeadIds } });
    await Customer.deleteMany({ _id: { $in: createdCustomerIds } });
    if (empId) {
      await Notification.deleteMany({ recipientId: empId });
      await ActivityLog.deleteMany({ actorId: empId });
    }
    await ActivityLog.deleteMany({
      entityId: { $in: [...createdCustomerIds, ...createdLeadIds, ...createdProductIds] },
    });
    await ActivityLog.deleteMany({ entityRef: TEST_EMP_EMAIL });
    await User.deleteOne({ email: TEST_EMP_EMAIL });

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('manages Customers CRUD, nested merge updates, histories, and ownership scope', async () => {
    // Employee creates customer (auto-assigned to employee)
    const empCustRes = await apiRequest('/customers', {
      method: 'POST',
      token: empToken,
      body: {
        companyName: 'Apex Industries Pvt Ltd',
        contactPersonName: 'Ramesh Patel',
        mobile: '9825011111',
        email: 'ramesh@apexind.example',
        address: {
          line1: 'Plot 12, GIDC',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pincode: '382445',
        },
        businessDetails: {
          gstin: '24AAAAA0000A1Z5',
          industry: 'Manufacturing',
        },
      },
    });
    assert.equal(empCustRes.status, 201);
    const empCustId = empCustRes.json.data._id;
    createdCustomerIds.push(empCustId);
    assert.ok(empCustRes.json.data.customerCode.startsWith('CUST-'));

    // Admin creates another customer assigned to Admin
    const adminCustRes = await apiRequest('/customers', {
      method: 'POST',
      token: adminToken,
      body: {
        companyName: 'Vertex Engineering Works',
        contactPersonName: 'Suresh Shah',
        mobile: '9825022222',
      },
    });
    assert.equal(adminCustRes.status, 201);
    const adminCustId = adminCustRes.json.data._id;
    createdCustomerIds.push(adminCustId);

    // Employee without viewAll is blocked from Admin's customer
    const forbiddenCust = await apiRequest(`/customers/${adminCustId}`, { token: empToken });
    assert.equal(forbiddenCust.status, 403);

    // Nested update preserves city/gstin while updating pincode & industry
    const updateRes = await apiRequest(`/customers/${empCustId}`, {
      method: 'PUT',
      token: empToken,
      body: {
        address: { pincode: '382449' },
        businessDetails: { industry: 'Heavy Engineering' },
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json.data.address.city, 'Ahmedabad');
    assert.equal(updateRes.json.data.address.pincode, '382449');
    assert.equal(updateRes.json.data.businessDetails.gstin, '24AAAAA0000A1Z5');
    assert.equal(updateRes.json.data.businessDetails.industry, 'Heavy Engineering');

    // Customer history endpoints return 200
    const quoteHist = await apiRequest(`/customers/${empCustId}/quotations`, { token: empToken });
    assert.equal(quoteHist.status, 200);
    const followUpHist = await apiRequest(`/customers/${empCustId}/follow-ups`, { token: empToken });
    assert.equal(followUpHist.status, 200);

    // Status toggle
    const deactivateRes = await apiRequest(`/customers/${empCustId}/status`, {
      method: 'PATCH',
      token: empToken,
      body: { isActive: false },
    });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.json.data.isActive, false);
  });

  it('manages Leads workflow: create, assign with notification, categorize, and convert to Customer', async () => {
    // Admin creates a lead
    const leadRes = await apiRequest('/leads', {
      method: 'POST',
      token: adminToken,
      body: {
        companyName: 'Nova Automation Corp',
        contactPersonName: 'Kiran Desai',
        mobile: '9898033333',
        email: 'kiran@novaauto.example',
        source: 'Website Inquiry',
        requirementSummary: 'Need 2 CNC Hydraulic Presses',
        estimatedValue: 450000,
        category: 'New',
      },
    });
    assert.equal(leadRes.status, 201);
    const leadId = leadRes.json.data._id;
    createdLeadIds.push(leadId);
    assert.ok(leadRes.json.data.leadCode.startsWith('LEAD-'));

    // Employee without leads.assign cannot assign
    const deniedAssign = await apiRequest(`/leads/${leadId}/assign`, {
      method: 'PATCH',
      token: empToken,
      body: { assignedTo: empId },
    });
    assert.equal(deniedAssign.status, 403);

    // Admin assigns lead to Employee -> creates LEAD_ASSIGNED notification
    const assignRes = await apiRequest(`/leads/${leadId}/assign`, {
      method: 'PATCH',
      token: adminToken,
      body: { assignedTo: empId },
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.json.data.assignedTo._id, empId);

    const notifCount = await Notification.countDocuments({
      recipientId: empId,
      relatedId: leadId,
      type: 'LEAD_ASSIGNED',
    });
    assert.equal(notifCount, 1);

    // Assigned employee updates category New -> Hot -> Cold
    const hotRes = await apiRequest(`/leads/${leadId}/category`, {
      method: 'PATCH',
      token: empToken,
      body: { category: 'Hot', reason: 'Requested urgent quotation' },
    });
    assert.equal(hotRes.status, 200);
    assert.equal(hotRes.json.data.category, 'Hot');
    assert.equal(hotRes.json.data.categoryHistory.length, 2);

    // Convert lead to Customer
    const convertRes = await apiRequest(`/leads/${leadId}/convert`, {
      method: 'POST',
      token: empToken,
      body: {
        businessDetails: { gstin: '24BBBBB1111B1Z2', industry: 'Automation' },
      },
    });
    assert.equal(convertRes.status, 201);
    const convertedCustId = convertRes.json.data.customer._id;
    createdCustomerIds.push(convertedCustId);
    assert.equal(convertRes.json.data.lead.category, 'Converted');
    assert.equal(convertRes.json.data.customer.sourceLeadId, leadId);

    // Duplicate conversion prevented cleanly
    const duplicateConvert = await apiRequest(`/leads/${leadId}/convert`, {
      method: 'POST',
      token: empToken,
      body: {},
    });
    assert.equal(duplicateConvert.status, 409);
    assert.equal(duplicateConvert.json.code, 'LEAD_ALREADY_CONVERTED');

    // List leads returns categorySummary
    const listRes = await apiRequest('/leads', { token: empToken });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.json.data.categorySummary.Converted >= 1);
  });

  it('manages Products catalog, technical specs, multi-image uploads, primary switch, and cleanup', async () => {
    // Employee without products.create cannot create a product
    const deniedProd = await apiRequest('/products', {
      method: 'POST',
      token: empToken,
      body: {
        productName: 'Blocked Product',
        unitPrice: 1000,
      },
    });
    assert.equal(deniedProd.status, 403);

    // Admin creates product with technical specs
    const prodRes = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      body: {
        productName: 'Hydraulic Shearing Machine HSH-2500',
        productCode: 'MTE-HSH-2500-TEST',
        hsnCode: '8462',
        category: 'Sheet Metal Machinery',
        description: 'Heavy duty industrial hydraulic shearing machine',
        technicalSpecs: [
          { label: 'Cutting Capacity', value: '6', unit: 'mm' },
          { label: 'Cutting Length', value: '2500', unit: 'mm' },
          { label: 'Motor Power', value: '7.5', unit: 'HP' },
        ],
        unitPrice: 325000,
        unit: 'Nos',
        gstRate: 18,
      },
    });
    assert.equal(prodRes.status, 201);
    const productId = prodRes.json.data._id;
    createdProductIds.push(productId);
    assert.equal(prodRes.json.data.technicalSpecs.length, 3);

    // Employee CAN view products and categories
    const empListProd = await apiRequest('/products?search=HSH-2500', { token: empToken });
    assert.equal(empListProd.status, 200);
    assert.equal(empListProd.json.data.length, 1);

    const catsRes = await apiRequest('/products/categories', { token: empToken });
    assert.equal(catsRes.status, 200);
    assert.ok(catsRes.json.data.includes('Sheet Metal Machinery'));

    // Upload 2 product photographs
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const form = new FormData();
    form.append('images', new Blob([pngBytes], { type: 'image/png' }), 'machine-front.png');
    form.append('images', new Blob([pngBytes], { type: 'image/png' }), 'machine-side.png');

    const uploadRes = await apiRequest(`/products/${productId}/images`, {
      method: 'POST',
      token: adminToken,
      body: form,
    });
    assert.equal(uploadRes.status, 200);
    assert.equal(uploadRes.json.data.images.length, 2);
    assert.equal(uploadRes.json.data.images[0].isPrimary, true);
    assert.equal(uploadRes.json.data.images[1].isPrimary, false);

    const firstImgId = uploadRes.json.data.images[0]._id;
    const secondImgId = uploadRes.json.data.images[1]._id;
    const secondImgUrl = uploadRes.json.data.images[1].url;

    // Switch primary image to second image
    const switchRes = await apiRequest(`/products/${productId}/images/${secondImgId}/primary`, {
      method: 'PATCH',
      token: adminToken,
    });
    assert.equal(switchRes.status, 200);
    assert.equal(switchRes.json.data.images[0].isPrimary, false);
    assert.equal(switchRes.json.data.images[1].isPrimary, true);

    // Delete second (primary) image -> first image auto-promoted & file deleted from disk
    const deleteImgRes = await apiRequest(`/products/${productId}/images/${secondImgId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteImgRes.status, 200);
    assert.equal(deleteImgRes.json.data.images.length, 1);
    assert.equal(deleteImgRes.json.data.images[0]._id, firstImgId);
    assert.equal(deleteImgRes.json.data.images[0].isPrimary, true);

    const deletedAssetRes = await fetch(`${baseUrl}${secondImgUrl}`);
    assert.equal(deletedAssetRes.status, 404);
  });
});

