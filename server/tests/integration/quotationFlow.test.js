const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const app = require('../../src/app');
const { env, validateEnv } = require('../../src/config/env');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Customer = require('../../src/models/Customer.model');
const Product = require('../../src/models/Product.model');
const Quotation = require('../../src/models/Quotation.model');
const ActivityLog = require('../../src/models/ActivityLog.model');
const { seedInitialAdmin } = require('../../src/seeders/adminSeeder');
const { seedCompanySettings } = require('../../src/seeders/settingsSeeder');
const { closePdfBrowser } = require('../../src/services/pdf.service');
const { UPLOADS_ROOT } = require('../../src/utils/fileHelper');

let server;
let baseUrl;
let adminToken;
let customerId;
let productId;
const createdQuotationIds = [];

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
    const arrayBuffer = await response.arrayBuffer();
    return {
      status: response.status,
      contentType,
      buffer: Buffer.from(arrayBuffer),
      disposition: response.headers.get('content-disposition'),
    };
  }

  const json = await response.json();
  return { status: response.status, contentType, json };
};

describe('Phase 4 Integration: Quotations, Snapshots, Revisions, Statuses & PDF Generation', () => {
  before(async () => {
    validateEnv();
    await connectDB();
    await seedInitialAdmin();
    await seedCompanySettings();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: env.seed.adminEmail, password: env.seed.adminPassword },
    });
    assert.equal(loginRes.status, 200);
    adminToken = loginRes.json.data.accessToken;

    const custRes = await apiRequest('/customers', {
      method: 'POST',
      token: adminToken,
      body: {
        companyName: 'Zenith Precision Tools',
        contactPersonName: 'Mahesh Mehta',
        mobile: '9825099999',
        email: 'mahesh@zenith.example',
        address: { line1: 'GIDC Phase 3', city: 'Rajkot', state: 'Gujarat', pincode: '360003' },
        businessDetails: { gstin: '24ZZZZZ9999Z1Z1' },
      },
    });
    assert.equal(custRes.status, 201);
    customerId = custRes.json.data._id;

    const prodRes = await apiRequest('/products', {
      method: 'POST',
      token: adminToken,
      body: {
        productName: 'CNC Bending Press 100T',
        productCode: 'MTE-CNC-100T-PHASE4',
        hsnCode: '8462',
        category: 'Press Brakes',
        description: 'Servo-controlled hydraulic press brake',
        technicalSpecs: [
          { label: 'Bending Capacity', value: '100', unit: 'Ton' },
          { label: 'Working Length', value: '3200', unit: 'mm' },
        ],
        unitPrice: 500000,
        unit: 'Nos',
        gstRate: 18,
      },
    });
    assert.equal(prodRes.status, 201);
    productId = prodRes.json.data._id;

    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const form = new FormData();
    form.append('images', new Blob([pngBytes], { type: 'image/png' }), 'press-brake.png');
    const imgRes = await apiRequest(`/products/${productId}/images`, {
      method: 'POST',
      token: adminToken,
      body: form,
    });
    assert.equal(imgRes.status, 200);
  });

  after(async () => {
    await closePdfBrowser();

    if (productId) {
      const prod = await Product.findById(productId).lean();
      for (const img of prod?.images || []) {
        if (img.url?.startsWith('/uploads/')) {
          const fullPath = path.resolve(UPLOADS_ROOT, img.url.replace(/^\/uploads\//, ''));
          await fs.promises.unlink(fullPath).catch(() => {});
        }
      }
      await Product.deleteOne({ _id: productId });
    }

    await Quotation.deleteMany({ _id: { $in: createdQuotationIds } });
    if (customerId) await Customer.deleteOne({ _id: customerId });
    await ActivityLog.deleteMany({
      entityId: { $in: [...createdQuotationIds, customerId, productId].filter(Boolean) },
    });

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('creates quotation with snapshot, edits Draft, locks after Sent, revises R1, and generates A4 PDF', async () => {
    // 1. Create Draft Quotation
    const createRes = await apiRequest('/quotations', {
      method: 'POST',
      token: adminToken,
      body: {
        customerId,
        taxType: 'CGST_SGST',
        items: [
          {
            productId,
            includeImage: true,
            quantity: 1,
            discountType: 'NONE',
          },
        ],
        additionalCharges: [{ label: 'Installation & Commissioning', amount: 15000, gstRate: 18 }],
      },
    });
    assert.equal(createRes.status, 201);
    const q0 = createRes.json.data;
    createdQuotationIds.push(q0._id);
    assert.equal(q0.revisionNumber, 0);
    assert.equal(q0.isLatestRevision, true);
    assert.equal(q0.status, 'Draft');
    assert.equal(q0.items[0].productName, 'CNC Bending Press 100T');
    assert.ok(q0.items[0].imageUrl.startsWith('/uploads/products/'));
    // (500,000 + 15,000) * 1.18 = 607,700
    assert.equal(q0.grandTotal, 607700);

    // 2. Edit Draft Quotation
    const editRes = await apiRequest(`/quotations/${q0._id}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        items: [{ productId, includeImage: true, quantity: 2 }],
        additionalCharges: [],
      },
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.json.data.grandTotal, 1180000);

    // 3. Mutate Product price in catalog -> existing quotation snapshot MUST remain unchanged
    await apiRequest(`/products/${productId}`, {
      method: 'PUT',
      token: adminToken,
      body: { unitPrice: 650000 },
    });
    const fetchQ0 = await apiRequest(`/quotations/${q0._id}`, { token: adminToken });
    assert.equal(fetchQ0.json.data.items[0].unitPrice, 500000);
    assert.equal(fetchQ0.json.data.grandTotal, 1180000);

    // 4. Transition status Draft -> Sent -> Under Negotiation
    const sentRes = await apiRequest(`/quotations/${q0._id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Sent', remarks: 'Downloaded PDF and handed over to client' },
    });
    assert.equal(sentRes.status, 200);
    assert.equal(sentRes.json.data.status, 'Sent');
    assert.equal(sentRes.json.data.statusHistory.length, 2);

    // 5. Direct edit on Sent quotation must be rejected
    const blockedEdit = await apiRequest(`/quotations/${q0._id}`, {
      method: 'PUT',
      token: adminToken,
      body: { internalNotes: 'Should be blocked' },
    });
    assert.equal(blockedEdit.status, 400);
    assert.equal(blockedEdit.json.code, 'QUOTATION_NOT_EDITABLE');

    // 6. Create Revision R1 with updated pricing and discount
    const reviseRes = await apiRequest(`/quotations/${q0._id}/revise`, {
      method: 'POST',
      token: adminToken,
      body: {
        revisionNotes: 'Applied 5% negotiated discount on revised offer',
        status: 'Sent',
        items: [{ productId, includeImage: true, quantity: 2, unitPrice: 500000 }],
        overallDiscountType: 'PERCENT',
        overallDiscountValue: 5,
      },
    });
    assert.equal(reviseRes.status, 201);
    const q1 = reviseRes.json.data;
    createdQuotationIds.push(q1._id);
    assert.equal(q1.revisionNumber, 1);
    assert.equal(q1.quotationNumber, `${q0.baseQuotationNumber}-R1`);
    assert.equal(q1.isLatestRevision, true);
    // 1,000,000 - 5% = 950,000 + 18% GST = 1,121,000
    assert.equal(q1.grandTotal, 1121000);

    // Verify Q0 marked Revised & isLatestRevision = false
    const revisionsRes = await apiRequest(`/quotations/${q1._id}/revisions`, {
      token: adminToken,
    });
    assert.equal(revisionsRes.status, 200);
    assert.equal(revisionsRes.json.data.length, 2);
    const r1Doc = revisionsRes.json.data.find((r) => r.revisionNumber === 1);
    const r0Doc = revisionsRes.json.data.find((r) => r.revisionNumber === 0);
    assert.equal(r1Doc.isLatestRevision, true);
    assert.equal(r0Doc.isLatestRevision, false);
    assert.equal(r0Doc.status, 'Revised');

    // 7. Generate and verify A4 PDF download
    const pdfRes = await apiRequest(`/quotations/${q1._id}/pdf`, { token: adminToken });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.contentType, 'application/pdf');
    assert.ok(pdfRes.disposition.includes('.pdf'));
    assert.equal(pdfRes.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(pdfRes.buffer.length > 5000);
  });
});

