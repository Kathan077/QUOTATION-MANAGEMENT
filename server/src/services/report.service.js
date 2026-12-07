const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const Lead = require('../models/Lead.model');
const User = require('../models/User.model');
const {
  QUOTATION_STATUSES,
  QUOTATION_STATUS_LIST,
  LEAD_CATEGORIES,
  LEAD_CATEGORY_LIST,
  FOLLOW_UP_STATUSES,
  USER_ROLES,
} = require('../config/constants');
const { startOfDay, endOfDay } = require('../utils/dateHelper');
const { toObjectId, buildOverdueCondExpr } = require('../utils/dbHelper');
const { buildScopedFilter, hasFullModuleAccess } = require('../middlewares/scope.middleware');

const buildDateRangeClause = (field, fromDate, toDate) => {
  if (!fromDate && !toDate) return {};
  const range = {};
  if (fromDate) range.$gte = startOfDay(fromDate);
  if (toDate) range.$lte = endOfDay(toDate);
  return { [field]: range };
};

const canViewAllReports = (user) =>
  user.role === USER_ROLES.ADMIN || hasFullModuleAccess(user, 'reports');

const resolveReportScope = (user, moduleName, baseFilter) => {
  if (canViewAllReports(user)) {
    return { ...baseFilter };
  }
  return buildScopedFilter(user, moduleName, baseFilter, ['assignedTo', 'createdBy']);
};

/**
 * Section 5.1 Quotation Reports (Total, Period, Pending, Accepted, Rejected/Lost, Revised, Expired, Customer-wise, Value).
 */
const getQuotationReport = async ({ query = {}, user }) => {
  const baseFilter = {
    ...buildDateRangeClause('quotationDate', query.fromDate, query.toDate),
  };
  if (query.assignedTo && canViewAllReports(user)) {
    baseFilter.assignedTo = toObjectId(query.assignedTo);
  }
  if (query.customerId) {
    baseFilter.customerId = toObjectId(query.customerId);
  }
  if (query.status) {
    baseFilter.status = query.status;
  }

  const scopedFilter = resolveReportScope(user, 'quotations', baseFilter);

  const [statusBreakdownAgg, customerWiseSummary, recentList] = await Promise.all([
    Quotation.aggregate([
      { $match: scopedFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalValue: { $sum: '$grandTotal' },
        },
      },
    ]),
    Quotation.aggregate([
      { $match: scopedFilter },
      {
        $group: {
          _id: '$customerId',
          customerName: { $first: '$customerSnapshot.companyName' },
          totalQuotations: { $sum: 1 },
          wonQuotations: {
            $sum: { $cond: [{ $eq: ['$status', QUOTATION_STATUSES.WON] }, 1, 0] },
          },
          totalQuotedValue: { $sum: '$grandTotal' },
          wonValue: {
            $sum: { $cond: [{ $eq: ['$status', QUOTATION_STATUSES.WON] }, '$grandTotal', 0] },
          },
        },
      },
      { $sort: { totalQuotedValue: -1 } },
      { $limit: 50 },
    ]),
    Quotation.find(scopedFilter)
      .populate('customerId', 'customerCode companyName')
      .populate('assignedTo', 'name email')
      .select(
        'quotationNumber revisionNumber status grandTotal quotationDate validityDate customerSnapshot'
      )
      .sort({ quotationDate: -1 })
      .limit(100)
      .lean(),
  ]);

  const statusMap = Object.fromEntries(
    QUOTATION_STATUS_LIST.map((status) => [status, { count: 0, totalValue: 0 }])
  );
  let totalQuotations = 0;
  let totalQuotedValue = 0;

  for (const row of statusBreakdownAgg) {
    if (row._id && statusMap[row._id]) {
      statusMap[row._id] = {
        count: row.count,
        totalValue: Math.round(row.totalValue * 100) / 100,
      };
      totalQuotations += row.count;
      totalQuotedValue += row.totalValue;
    }
  }

  const pendingCount =
    statusMap[QUOTATION_STATUSES.DRAFT].count +
    statusMap[QUOTATION_STATUSES.SENT].count +
    statusMap[QUOTATION_STATUSES.FOLLOW_UP_PENDING].count +
    statusMap[QUOTATION_STATUSES.UNDER_NEGOTIATION].count +
    statusMap[QUOTATION_STATUSES.ON_HOLD].count;

  return {
    summary: {
      totalQuotations,
      pendingCount,
      acceptedCount: statusMap[QUOTATION_STATUSES.WON].count,
      rejectedOrLostCount: statusMap[QUOTATION_STATUSES.LOST].count,
      revisedCount: statusMap[QUOTATION_STATUSES.REVISED].count,
      expiredCount: statusMap[QUOTATION_STATUSES.EXPIRED].count,
      totalQuotedValue: Math.round(totalQuotedValue * 100) / 100,
      wonValue: statusMap[QUOTATION_STATUSES.WON].totalValue,
    },
    statusBreakdown: statusMap,
    customerWiseSummary,
    records: recentList,
  };
};

/**
 * Section 5.2 Follow-up Reports (Today, Upcoming, Overdue, Completed, Employee/Customer/Quotation-wise).
 */
const getFollowUpReport = async ({ query = {}, user }) => {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();

  const baseFilter = {
    ...buildDateRangeClause('scheduledDate', query.fromDate, query.toDate),
  };
  if (query.assignedTo && canViewAllReports(user)) {
    baseFilter.assignedTo = toObjectId(query.assignedTo);
  }
  if (query.customerId) {
    baseFilter.customerId = toObjectId(query.customerId);
  }

  const scopedFilter = resolveReportScope(user, 'followUps', baseFilter);
  const overdueCond = buildOverdueCondExpr(todayStart);

  const [summaryAgg, employeeWise, customerWise, quotationWise] = await Promise.all([
    FollowUp.aggregate([
      { $match: scopedFilter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          todayCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $in: ['$status', [FOLLOW_UP_STATUSES.PENDING, FOLLOW_UP_STATUSES.OVERDUE]] },
                    { $gte: ['$scheduledDate', todayStart] },
                    { $lte: ['$scheduledDate', todayEnd] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          upcomingCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', FOLLOW_UP_STATUSES.PENDING] },
                    { $gt: ['$scheduledDate', todayEnd] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          overdueCount: {
            $sum: { $cond: [overdueCond, 1, 0] },
          },
          completedCount: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.COMPLETED] }, 1, 0] },
          },
        },
      },
    ]),
    FollowUp.aggregate([
      { $match: scopedFilter },
      {
        $group: {
          _id: '$assignedTo',
          total: { $sum: 1 },
          pending: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.PENDING] }, 1, 0] },
          },
          overdue: {
            $sum: { $cond: [overdueCond, 1, 0] },
          },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.COMPLETED] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'employee',
        },
      },
      { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          employeeId: '$_id',
          employeeName: '$employee.name',
          employeeEmail: '$employee.email',
          total: 1,
          pending: 1,
          overdue: 1,
          completed: 1,
        },
      },
    ]),
    FollowUp.aggregate([
      { $match: scopedFilter },
      {
        $group: {
          _id: '$customerId',
          totalFollowUps: { $sum: 1 },
          completedFollowUps: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.COMPLETED] }, 1, 0] },
          },
          lastScheduledDate: { $max: '$scheduledDate' },
        },
      },
      {
        $lookup: {
          from: 'customers',
          localField: '_id',
          foreignField: '_id',
          as: 'customer',
        },
      },
      { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          customerId: '$_id',
          companyName: '$customer.companyName',
          customerCode: '$customer.customerCode',
          totalFollowUps: 1,
          completedFollowUps: 1,
          lastScheduledDate: 1,
        },
      },
      { $sort: { totalFollowUps: -1 } },
      { $limit: 50 },
    ]),
    FollowUp.aggregate([
      { $match: scopedFilter },
      {
        $group: {
          _id: '$quotationId',
          totalFollowUps: { $sum: 1 },
          completedFollowUps: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.COMPLETED] }, 1, 0] },
          },
          lastScheduledDate: { $max: '$scheduledDate' },
        },
      },
      {
        $lookup: {
          from: 'quotations',
          localField: '_id',
          foreignField: '_id',
          as: 'quotation',
        },
      },
      { $unwind: { path: '$quotation', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          quotationId: '$_id',
          quotationNumber: '$quotation.quotationNumber',
          quotationStatus: '$quotation.status',
          totalFollowUps: 1,
          completedFollowUps: 1,
          lastScheduledDate: 1,
        },
      },
      { $sort: { lastScheduledDate: -1 } },
      { $limit: 50 },
    ]),
  ]);

  const summary = summaryAgg[0] || {
    total: 0,
    todayCount: 0,
    upcomingCount: 0,
    overdueCount: 0,
    completedCount: 0,
  };

  return {
    summary,
    employeeWise,
    customerWise,
    quotationWise,
  };
};

/**
 * Section 5.3 Lead Reports (Total, New, Hot, Warm, Cold, Converted, Lost + conversion rate).
 */
const getLeadReport = async ({ query = {}, user }) => {
  const baseFilter = {
    isArchived: false,
    ...buildDateRangeClause('createdAt', query.fromDate, query.toDate),
  };
  if (query.assignedTo && canViewAllReports(user)) {
    baseFilter.assignedTo = toObjectId(query.assignedTo);
  }

  const scopedFilter = resolveReportScope(user, 'leads', baseFilter);

  const categoryAgg = await Lead.aggregate([
    { $match: scopedFilter },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        estimatedValue: { $sum: '$estimatedValue' },
      },
    },
  ]);

  const breakdown = Object.fromEntries(
    LEAD_CATEGORY_LIST.map((cat) => [cat, { count: 0, estimatedValue: 0 }])
  );
  let totalLeads = 0;
  let totalEstimatedValue = 0;

  for (const row of categoryAgg) {
    if (row._id && breakdown[row._id]) {
      breakdown[row._id] = {
        count: row.count,
        estimatedValue: Math.round(row.estimatedValue * 100) / 100,
      };
      totalLeads += row.count;
      totalEstimatedValue += row.estimatedValue;
    }
  }

  const convertedCount = breakdown[LEAD_CATEGORIES.CONVERTED].count;
  const conversionRatePercent =
    totalLeads > 0 ? Math.round((convertedCount / totalLeads) * 10000) / 100 : 0;

  return {
    summary: {
      totalLeads,
      newLeads: breakdown[LEAD_CATEGORIES.NEW].count,
      hotLeads: breakdown[LEAD_CATEGORIES.HOT].count,
      warmLeads: breakdown[LEAD_CATEGORIES.WARM].count,
      coldLeads: breakdown[LEAD_CATEGORIES.COLD].count,
      convertedLeads: convertedCount,
      lostLeads: breakdown[LEAD_CATEGORIES.LOST].count,
      conversionRatePercent,
      totalEstimatedValue: Math.round(totalEstimatedValue * 100) / 100,
    },
    breakdown,
  };
};

/**
 * Section 5.4 Employee Activity Reports (Quotations created, follow-ups, pending, overdue, completed).
 */
const getEmployeeActivityReport = async ({ query = {}, user }) => {
  const todayStart = startOfDay();
  const showAll = canViewAllReports(user);

  const userFilter = showAll ? {} : { _id: user._id };
  const quoteMatch = {
    ...buildDateRangeClause('quotationDate', query.fromDate, query.toDate),
  };
  const followUpMatch = {
    ...buildDateRangeClause('scheduledDate', query.fromDate, query.toDate),
  };

  if (!showAll) {
    quoteMatch.assignedTo = user._id;
    followUpMatch.assignedTo = user._id;
  } else if (query.assignedTo) {
    const targetObjectId = toObjectId(query.assignedTo);
    userFilter._id = targetObjectId;
    quoteMatch.assignedTo = targetObjectId;
    followUpMatch.assignedTo = targetObjectId;
  }

  const overdueCond = buildOverdueCondExpr(todayStart);

  const [users, quoteAgg, followUpAgg] = await Promise.all([
    User.find(userFilter).select('_id name email designation role isActive').sort({ name: 1 }).lean(),
    Quotation.aggregate([
      { $match: quoteMatch },
      {
        $group: {
          _id: '$assignedTo',
          quotationsCreated: { $sum: 1 },
          totalQuotedValue: { $sum: '$grandTotal' },
          wonQuotations: {
            $sum: { $cond: [{ $eq: ['$status', QUOTATION_STATUSES.WON] }, 1, 0] },
          },
          wonValue: {
            $sum: { $cond: [{ $eq: ['$status', QUOTATION_STATUSES.WON] }, '$grandTotal', 0] },
          },
        },
      },
    ]),
    FollowUp.aggregate([
      { $match: followUpMatch },
      {
        $group: {
          _id: '$assignedTo',
          totalFollowUps: { $sum: 1 },
          pendingFollowUps: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.PENDING] }, 1, 0] },
          },
          overdueFollowUps: {
            $sum: { $cond: [overdueCond, 1, 0] },
          },
          completedFollowUps: {
            $sum: { $cond: [{ $eq: ['$status', FOLLOW_UP_STATUSES.COMPLETED] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const quoteMap = new Map(quoteAgg.map((q) => [String(q._id), q]));
  const followUpMap = new Map(followUpAgg.map((f) => [String(f._id), f]));

  const employees = users.map((emp) => {
    const q = quoteMap.get(String(emp._id)) || {};
    const f = followUpMap.get(String(emp._id)) || {};
    return {
      employeeId: emp._id,
      name: emp.name,
      email: emp.email,
      designation: emp.designation,
      role: emp.role,
      isActive: emp.isActive,
      quotationsCreated: q.quotationsCreated || 0,
      totalQuotedValue: Math.round((q.totalQuotedValue || 0) * 100) / 100,
      wonQuotations: q.wonQuotations || 0,
      wonValue: Math.round((q.wonValue || 0) * 100) / 100,
      totalFollowUps: f.totalFollowUps || 0,
      pendingFollowUps: f.pendingFollowUps || 0,
      overdueFollowUps: f.overdueFollowUps || 0,
      completedFollowUps: f.completedFollowUps || 0,
    };
  });

  return { employees };
};

module.exports = {
  getQuotationReport,
  getFollowUpReport,
  getLeadReport,
  getEmployeeActivityReport,
};
