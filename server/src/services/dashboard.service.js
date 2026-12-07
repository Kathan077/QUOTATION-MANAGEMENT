const Customer = require('../models/Customer.model');
const Lead = require('../models/Lead.model');
const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const User = require('../models/User.model');
const {
  QUOTATION_STATUSES,
  LEAD_CATEGORY_LIST,
  FOLLOW_UP_STATUSES,
  USER_ROLES,
} = require('../config/constants');
const { startOfDay, endOfDay } = require('../utils/dateHelper');
const { buildOverdueFollowUpFilter, buildOverdueCondExpr } = require('../utils/dbHelper');
const {
  buildScopedFilter,
  hasFullModuleAccess,
  mergeFilters,
} = require('../middlewares/scope.middleware');
const cacheService = require('./cache.service');

const DASHBOARD_CACHE_TTL_MS = 30 * 1000;

const PENDING_QUOTE_STATUSES = [
  QUOTATION_STATUSES.DRAFT,
  QUOTATION_STATUSES.SENT,
  QUOTATION_STATUSES.FOLLOW_UP_PENDING,
  QUOTATION_STATUSES.UNDER_NEGOTIATION,
  QUOTATION_STATUSES.ON_HOLD,
];

/**
 * Computes all KPIs, follow-up alerts, lead breakdown, recent quotations, and admin employee overview (cached with write invalidation).
 */
const getDashboardSummary = async ({ user }) => {
  const cacheKey = cacheService.buildNamespacedKey('dashboard', String(user._id));

  return cacheService.getOrSet(cacheKey, DASHBOARD_CACHE_TTL_MS, async () => {
    const todayStart = startOfDay();
    const todayEnd = endOfDay();

    const customerScope = buildScopedFilter(user, 'customers', {}, ['assignedTo', 'createdBy']);
    const leadScope = buildScopedFilter(user, 'leads', { isArchived: false }, [
      'assignedTo',
      'createdBy',
    ]);
    const quoteScope = buildScopedFilter(user, 'quotations', {}, ['assignedTo', 'createdBy']);
    const latestQuoteScope = buildScopedFilter(
      user,
      'quotations',
      { isLatestRevision: true },
      ['assignedTo', 'createdBy']
    );
    const followUpScope = buildScopedFilter(user, 'followUps', {}, ['assignedTo', 'createdBy']);
    const combineFollowUp = (extra) => mergeFilters(followUpScope, extra);
    const overdueMatch = buildOverdueFollowUpFilter(todayStart);

    const [
      totalCustomers,
      totalLeads,
      totalQuotationsCreated,
      quoteAgg,
      leadAgg,
      dueTodayCount,
      upcomingCount,
      overdueCount,
      overdueFollowUps,
      upcomingFollowUps,
      recentQuotations,
    ] = await Promise.all([
      Customer.countDocuments(customerScope),
      Lead.countDocuments(leadScope),
      Quotation.countDocuments(quoteScope),
      Quotation.aggregate([
        { $match: latestQuoteScope },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalValue: { $sum: '$grandTotal' },
          },
        },
      ]),
      Lead.aggregate([
        { $match: leadScope },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      FollowUp.countDocuments(
        combineFollowUp({
          status: { $in: [FOLLOW_UP_STATUSES.PENDING, FOLLOW_UP_STATUSES.OVERDUE] },
          scheduledDate: { $gte: todayStart, $lte: todayEnd },
        })
      ),
      FollowUp.countDocuments(
        combineFollowUp({
          status: FOLLOW_UP_STATUSES.PENDING,
          scheduledDate: { $gt: todayEnd },
        })
      ),
      FollowUp.countDocuments(combineFollowUp(overdueMatch)),
      FollowUp.find(combineFollowUp(overdueMatch))
        .populate('customerId', 'companyName contactPersonName mobile')
        .populate('quotationId', 'quotationNumber status grandTotal')
        .populate('assignedTo', 'name email')
        .sort({ scheduledDate: 1 })
        .limit(5)
        .lean(),
      FollowUp.find(
        combineFollowUp({
          status: { $in: [FOLLOW_UP_STATUSES.PENDING, FOLLOW_UP_STATUSES.OVERDUE] },
          scheduledDate: { $gte: todayStart },
        })
      )
        .populate('customerId', 'companyName contactPersonName mobile')
        .populate('quotationId', 'quotationNumber status grandTotal')
        .populate('assignedTo', 'name email')
        .sort({ scheduledDate: 1 })
        .limit(5)
        .lean(),
      Quotation.find(quoteScope)
        .populate('customerId', 'companyName contactPersonName')
        .populate('assignedTo', 'name email')
        .select(
          'quotationNumber revisionNumber status grandTotal quotationDate validityDate isLatestRevision'
        )
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    let pendingQuotations = 0;
    let acceptedQuotations = 0;
    let rejectedQuotations = 0;
    let expiredQuotations = 0;
    let totalPipelineValue = 0;
    let wonValue = 0;

    for (const row of quoteAgg) {
      if (PENDING_QUOTE_STATUSES.includes(row._id)) {
        pendingQuotations += row.count;
        totalPipelineValue += row.totalValue;
      } else if (row._id === QUOTATION_STATUSES.WON) {
        acceptedQuotations += row.count;
        wonValue += row.totalValue;
      } else if (row._id === QUOTATION_STATUSES.LOST) {
        rejectedQuotations += row.count;
      } else if (row._id === QUOTATION_STATUSES.EXPIRED) {
        expiredQuotations += row.count;
      }
    }

    const leadCategorySummary = Object.fromEntries(LEAD_CATEGORY_LIST.map((cat) => [cat, 0]));
    for (const row of leadAgg) {
      if (row._id && Object.prototype.hasOwnProperty.call(leadCategorySummary, row._id)) {
        leadCategorySummary[row._id] = row.count;
      }
    }

    let employeeActivityOverview = [];
    if (user.role === USER_ROLES.ADMIN || hasFullModuleAccess(user, 'reports')) {
      const [employees, empQuotes, empFollowUps] = await Promise.all([
        User.find({ isActive: true }).select('_id name email designation role').lean(),
        Quotation.aggregate([
          {
            $group: {
              _id: '$assignedTo',
              quotationsCount: { $sum: 1 },
              wonCount: {
                $sum: { $cond: [{ $eq: ['$status', QUOTATION_STATUSES.WON] }, 1, 0] },
              },
            },
          },
        ]),
        FollowUp.aggregate([
          {
            $group: {
              _id: '$assignedTo',
              pendingCount: {
                $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.PENDING] }, 1, 0] },
              },
              overdueCount: {
                $sum: { $cond: [buildOverdueCondExpr(todayStart), 1, 0] },
              },
              completedCount: {
                $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.COMPLETED] }, 1, 0] },
              },
            },
          },
        ]),
      ]);

      const quoteMap = new Map(empQuotes.map((q) => [String(q._id), q]));
      const followUpMap = new Map(empFollowUps.map((f) => [String(f._id), f]));

      employeeActivityOverview = employees.map((emp) => {
        const qStats = quoteMap.get(String(emp._id)) || {};
        const fStats = followUpMap.get(String(emp._id)) || {};
        return {
          employeeId: emp._id,
          name: emp.name,
          email: emp.email,
          designation: emp.designation,
          quotationsCount: qStats.quotationsCount || 0,
          wonCount: qStats.wonCount || 0,
          pendingFollowUps: fStats.pendingCount || 0,
          overdueFollowUps: fStats.overdueCount || 0,
          completedFollowUps: fStats.completedCount || 0,
        };
      });
    }

    return {
      overview: {
        totalCustomers,
        totalLeads,
        totalQuotationsCreated,
        pendingQuotations,
        acceptedQuotations,
        rejectedQuotations,
        expiredQuotations,
        totalPipelineValue: Math.round(totalPipelineValue * 100) / 100,
        wonValue: Math.round(wonValue * 100) / 100,
        dueTodayFollowUpsCount: dueTodayCount,
        upcomingFollowUpsCount: upcomingCount,
        overdueFollowUpsCount: overdueCount,
      },
      leadCategorySummary,
      overdueFollowUps,
      upcomingFollowUps,
      recentQuotations,
      employeeActivityOverview,
    };
  });
};

module.exports = {
  getDashboardSummary,
};
