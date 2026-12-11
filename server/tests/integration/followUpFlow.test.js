const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../../src/app');
const { env, validateEnv } = require('../../src/config/env');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Customer = require('../../src/models/Customer.model');
const Lead = require('../../src/models/Lead.model');
const Quotation = require('../../src/models/Quotation.model');
const FollowUp = require('../../src/models/FollowUp.model');
const Notification = require('../../src/models/Notification.model');
const ActivityLog = require('../../src/models/ActivityLog.model');
const { seedInitialAdmin } = require('../../src/seeders/adminSeeder');
const { seedCompanySettings } = require('../../src/seeders/settingsSeeder');
const { addDays } = require('../../src/utils/dateHelper');
const { runOverdueFollowUpJob } = require('../../src/jobs/overdueFollowUp.job');
const { runDailyRemindersJob } = require('../../src/jobs/dailyReminders.job');
const { runQuotationExpiryJob } = require('../../src/jobs/quotationExpiry.job');

let server;
let baseUrl;
let adminToken;
let customerId;
let leadId;
let activeQuoteId;
let expiredQuoteId;
const createdFollowUpIds = [];

const apiRequest = async (routePath, { method = 'GET', token = null, body = null } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}/api/v1${routePath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await response.json();
  return { status: response.status, json };
};

describe('Phase 5 Integration: Follow-up System, Reminders, Cron Jobs, Dashboards, Reports & Audit Logs', () => {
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

    const leadRes = await apiRequest('/leads', {
      method: 'POST',
      token: adminToken,
      body: {
        companyName: 'Orbit Heavy Fab Pvt Ltd',
        contactPersonName: 'Vikram Patel',
        mobile: '9825088888',
        email: 'vikram@orbitfab.example',
        category: 'Hot',
        estimatedValue: 250000,
      },
    });
    assert.equal(leadRes.status, 201);
    leadId = leadRes.json.data._id;

    // syncLeadToCustomer automatically links or creates the customer upon Lead creation
    const syncedCustomer = leadRes.json.data.convertedCustomerId;
    if (syncedCustomer) {
      customerId = typeof syncedCustomer === 'object' ? syncedCustomer._id : syncedCustomer;
    } else {
      const custRes = await apiRequest('/customers', {
        method: 'POST',
        token: adminToken,
        body: {
          companyName: 'Orbit Heavy Fab Pvt Ltd',
          contactPersonName: 'Vikram Patel',
          mobile: '9825088888',
          email: 'vikram@orbitfab.example',
        },
      });
      assert.equal(custRes.status, 201);
      customerId = custRes.json.data._id;
    }

    const activeQuoteRes = await apiRequest('/quotations', {
      method: 'POST',
      token: adminToken,
      body: {
        customerId,
        leadId,
        status: 'Sent',
        validityDate: addDays(new Date(), 30).toISOString(),
        items: [{ productName: 'Industrial Laser Cutter', quantity: 1, unitPrice: 250000, gstRate: 18 }],
      },
    });
    assert.equal(activeQuoteRes.status, 201);
    activeQuoteId = activeQuoteRes.json.data._id;

    const expiredQuoteRes = await apiRequest('/quotations', {
      method: 'POST',
      token: adminToken,
      body: {
        customerId,
        status: 'Sent',
        quotationDate: addDays(new Date(), -40).toISOString(),
        validityDate: addDays(new Date(), -2).toISOString(),
        items: [{ productName: 'Spare Nozzle Kit', quantity: 5, unitPrice: 2000, gstRate: 18 }],
      },
    });
    assert.equal(expiredQuoteRes.status, 201);
    expiredQuoteId = expiredQuoteRes.json.data._id;
  });

  after(async () => {
    await Notification.deleteMany({ relatedId: { $in: [...createdFollowUpIds, leadId, activeQuoteId] } });
    await FollowUp.deleteMany({
      $or: [{ _id: { $in: createdFollowUpIds } }, { quotationId: activeQuoteId }],
    });
    await Quotation.deleteMany({ _id: { $in: [activeQuoteId, expiredQuoteId].filter(Boolean) } });
    if (leadId) await Lead.deleteOne({ _id: leadId });
    await Customer.deleteMany({
      $or: [{ _id: customerId }, { sourceLeadId: leadId }].filter((c) => Object.values(c)[0]),
    });
    await ActivityLog.deleteMany({
      entityId: {
        $in: [...createdFollowUpIds, activeQuoteId, expiredQuoteId, leadId, customerId].filter(Boolean),
      },
    });

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('schedules, detects overdue, reschedules, records 10-field activity, and chains next follow-up', async () => {
    // 1. Schedule a follow-up for today
    const todayRes = await apiRequest('/follow-ups', {
      method: 'POST',
      token: adminToken,
      body: {
        customerId,
        quotationId: activeQuoteId,
        leadId,
        scheduledDate: new Date().toISOString(),
        purpose: 'Confirm technical approval with client',
        priority: 'High',
      },
    });
    assert.equal(todayRes.status, 201);
    const todayFollowUpId = todayRes.json.data._id;
    createdFollowUpIds.push(todayFollowUpId);
    assert.equal(todayRes.json.data.status, 'Pending');

    // 2. Run daily reminders job -> generates deduplicated DUE_TODAY notification
    const reminderRun1 = await runDailyRemindersJob();
    assert.ok(reminderRun1.dueTodayTotal >= 1);
    const reminderRun2 = await runDailyRemindersJob();
    assert.equal(reminderRun2.notificationsCreated, 0);

    // 3. Simulate future reference date (+2 days) -> overdue job marks Pending -> Overdue
    const overdueRun = await runOverdueFollowUpJob(addDays(new Date(), 2));
    assert.ok(overdueRun.markedCount >= 1);

    const checkOverdue = await apiRequest(`/follow-ups/${todayFollowUpId}`, { token: adminToken });
    assert.equal(checkOverdue.status, 200);
    assert.equal(checkOverdue.json.data.status, 'Overdue');
    assert.equal(checkOverdue.json.data.isOverdue, true);

    // 4. Reschedule overdue follow-up to tomorrow -> status resets cleanly & history retained
    const tomorrowIso = addDays(new Date(), 1).toISOString();
    const reschedRes = await apiRequest(`/follow-ups/${todayFollowUpId}/reschedule`, {
      method: 'PATCH',
      token: adminToken,
      body: { newDate: tomorrowIso, reason: 'Client requested call tomorrow afternoon' },
    });
    assert.equal(reschedRes.status, 200);
    assert.equal(reschedRes.json.data.status, 'Pending');
    assert.equal(reschedRes.json.data.isOverdue, false);
    assert.equal(reschedRes.json.data.rescheduleHistory.length, 1);

    // 5. Record 10-field activity outcome + update quotation & lead status + chain next follow-up
    const nextDateIso = addDays(new Date(), 5).toISOString();
    const recordRes = await apiRequest(`/follow-ups/${todayFollowUpId}/record`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        communicationNotes: 'Spoke with Mr. Vikram on phone regarding delivery timeline',
        customerResponse: 'Asking for 5% discount and postponed order until next week',
        discussionDetails: 'Explained warranty coverage and installation support',
        currentQuotationStatus: 'Under Negotiation',
        quotationStatusRemarks: 'Client negotiating price/delivery terms',
        leadCategory: 'Cold',
        leadCategoryReason: 'Postponed immediate procurement',
        nextFollowUpDate: nextDateIso,
        nextFollowUpPurpose: 'Share final decision check-in',
        additionalRemarks: 'Send revised quote if approved by MD',
      },
    });
    assert.equal(recordRes.status, 200);
    assert.equal(recordRes.json.data.status, 'Completed');
    assert.ok(recordRes.json.data.outcome.nextFollowUpId);
    createdFollowUpIds.push(recordRes.json.data.outcome.nextFollowUpId._id);

    // Verify Quotation & Lead were updated via follow-up
    const quoteCheck = await apiRequest(`/quotations/${activeQuoteId}`, { token: adminToken });
    assert.equal(quoteCheck.json.data.status, 'Under Negotiation');

    const leadCheck = await apiRequest(`/leads/${leadId}`, { token: adminToken });
    assert.equal(leadCheck.json.data.category, 'Cold');

    // Verify quotation follow-up history endpoint
    const quoteHistoryRes = await apiRequest(`/follow-ups/quotation/${activeQuoteId}/history`, {
      token: adminToken,
    });
    assert.equal(quoteHistoryRes.status, 200);
    assert.equal(quoteHistoryRes.json.data.followUps.length, 2);
  });

  it('expires lapsed quotations via job and verifies Dashboard, Reminders, Reports & Audit Log APIs', async () => {
    const expiryRes = await runQuotationExpiryJob();
    assert.ok(expiryRes.expiredCount >= 1);

    const expiredCheck = await apiRequest(`/quotations/${expiredQuoteId}`, { token: adminToken });
    assert.equal(expiredCheck.json.data.status, 'Expired');

    // Follow-up dashboard
    const fuDash = await apiRequest('/follow-ups/dashboard', { token: adminToken });
    assert.equal(fuDash.status, 200);
    assert.ok(fuDash.json.data.counts.completedCount >= 1);

    // Notifications & reminders summary
    const remSummary = await apiRequest('/notifications/reminders-summary', { token: adminToken });
    assert.equal(remSummary.status, 200);

    const notifsRes = await apiRequest('/notifications', { token: adminToken });
    assert.equal(notifsRes.status, 200);
    assert.ok(Array.isArray(notifsRes.json.data.notifications));

    const readAllRes = await apiRequest('/notifications/read-all', {
      method: 'PATCH',
      token: adminToken,
    });
    assert.equal(readAllRes.status, 200);

    // Main Admin Dashboard
    const mainDash = await apiRequest('/dashboard/summary', { token: adminToken });
    assert.equal(mainDash.status, 200);
    assert.ok(mainDash.json.data.overview.totalQuotationsCreated >= 2);
    assert.ok(Array.isArray(mainDash.json.data.employeeActivityOverview));

    // All 4 Reports (Section 5.1 - 5.4)
    const [qReport, fReport, lReport, eReport] = await Promise.all([
      apiRequest('/reports/quotations', { token: adminToken }),
      apiRequest('/reports/follow-ups', { token: adminToken }),
      apiRequest('/reports/leads', { token: adminToken }),
      apiRequest('/reports/employees', { token: adminToken }),
    ]);

    assert.equal(qReport.status, 200);
    assert.ok(qReport.json.data.summary.expiredCount >= 1);
    assert.equal(fReport.status, 200);
    assert.ok(fReport.json.data.summary.completedCount >= 1);
    assert.equal(lReport.status, 200);
    assert.ok(lReport.json.data.summary.totalLeads >= 1);
    assert.equal(eReport.status, 200);
    assert.ok(eReport.json.data.employees.length >= 1);

    // Activity logs endpoint
    const logsRes = await apiRequest('/activity-logs?limit=10', { token: adminToken });
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.json.data.length >= 1);
  });
});

