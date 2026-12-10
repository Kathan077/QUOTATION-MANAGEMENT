const FollowUp = require('../models/FollowUp.model');
const Customer = require('../models/Customer.model');
const Quotation = require('../models/Quotation.model');
const Lead = require('../models/Lead.model');
const {
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_PRIORITIES,
  NOTIFICATION_TYPES,
  ACTIVITY_MODULES,
  ACTIVITY_ACTIONS,
} = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { startOfDay, endOfDay, addDays } = require('../utils/dateHelper');
const {
  buildOverdueFollowUpFilter,
  normalizeText,
  withTransaction,
} = require('../utils/dbHelper');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const {
  buildScopedFilter,
  assertRecordAccess,
  hasFullModuleAccess,
  mergeFilters,
} = require('../middlewares/scope.middleware');
const { resolveActiveAssignee } = require('./user.service');
const { createNotificationSafe } = require('./notification.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const OWNER_FIELDS = ['assignedTo', 'createdBy'];

const ACTIVE_FOLLOWUP_STATUSES = [
  FOLLOW_UP_STATUSES.PENDING,
  FOLLOW_UP_STATUSES.OVERDUE,
  FOLLOW_UP_STATUSES.NEED_TO_SEND_QUOTATION,
  FOLLOW_UP_STATUSES.NEGOTIATION,
  FOLLOW_UP_STATUSES.ON_HOLD,
];

const CLOSED_FOLLOWUP_STATUSES = [
  FOLLOW_UP_STATUSES.COMPLETED,
  FOLLOW_UP_STATUSES.QUOTATION_SENT,
  FOLLOW_UP_STATUSES.WON,
  FOLLOW_UP_STATUSES.LOST,
];

const buildCompletedFollowUpMatch = async (scopedBase) => {
  const customersWithQuoteFollowUp = await FollowUp.distinct('customerId', {
    ...scopedBase,
    quotationId: { $ne: null },
  });

  if (!customersWithQuoteFollowUp.length) {
    return { status: { $in: CLOSED_FOLLOWUP_STATUSES } };
  }

  return {
    status: { $in: CLOSED_FOLLOWUP_STATUSES },
    $nor: [
      {
        customerId: { $in: customersWithQuoteFollowUp },
        quotationId: null,
        status: FOLLOW_UP_STATUSES.QUOTATION_SENT,
      },
    ],
  };
};

const resolveRecordedFollowUpStatus = ({ followUpStatus, currentQuotationStatus, currentStatus }) => {
  if (followUpStatus) return followUpStatus;
  if (currentQuotationStatus === 'Under Negotiation') return FOLLOW_UP_STATUSES.NEGOTIATION;
  if (currentQuotationStatus === 'On Hold') return FOLLOW_UP_STATUSES.ON_HOLD;
  if (currentQuotationStatus === 'Lost') return FOLLOW_UP_STATUSES.LOST;
  if (currentQuotationStatus === 'Won') return FOLLOW_UP_STATUSES.WON;
  return currentStatus === FOLLOW_UP_STATUSES.OVERDUE
    ? FOLLOW_UP_STATUSES.PENDING
    : currentStatus || FOLLOW_UP_STATUSES.PENDING;
};

const toDayStamp = (date = new Date()) => new Date(date).toISOString().slice(0, 10);

const assertNoDuplicateActiveFollowUp = async ({
  customerId,
  quotationId,
  scheduledDate,
  purpose,
}) => {
  const dayStart = startOfDay(scheduledDate);
  const dayEnd = endOfDay(scheduledDate);
  const normPurpose = normalizeText(purpose);

  const sameDayActive = await FollowUp.find({
    customerId,
    quotationId: quotationId || null,
    status: { $in: ACTIVE_FOLLOWUP_STATUSES },
    scheduledDate: { $gte: dayStart, $lte: dayEnd },
  })
    .select('_id purpose scheduledDate')
    .lean();

  const duplicate = sameDayActive.find((item) => normalizeText(item.purpose) === normPurpose);
  if (duplicate) {
    throw ApiError.conflict(
      quotationId
        ? 'An identical active follow-up is already scheduled for this quotation on the same date'
        : 'An identical active follow-up is already scheduled for this customer on the same date',
      'FOLLOWUP_ALREADY_SCHEDULED'
    );
  }
};

/**
 * Evaluates and marks any Pending follow-ups whose scheduled date has passed as Overdue.
 */
const syncOverdueFollowUps = async (referenceDate = new Date()) => {
  const cutoff = startOfDay(referenceDate);
  const dayStamp = toDayStamp(referenceDate);

  const overdueCandidates = await FollowUp.find({
    status: FOLLOW_UP_STATUSES.PENDING,
    scheduledDate: { $lt: cutoff },
  })
    .populate('customerId', 'companyName')
    .populate('quotationId', 'quotationNumber')
    .lean();

  if (overdueCandidates.length === 0) {
    return { markedCount: 0, notificationsCreated: 0 };
  }

  const candidateIds = overdueCandidates.map((item) => item._id);
  const now = new Date();

  const updateRes = await FollowUp.updateMany(
    { _id: { $in: candidateIds }, status: FOLLOW_UP_STATUSES.PENDING },
    {
      $set: {
        status: FOLLOW_UP_STATUSES.OVERDUE,
        isOverdue: true,
        overdueMarkedAt: now,
      },
    }
  );

  if (updateRes.modifiedCount > 0) {
    cacheService.bumpNamespace('dashboard');
  }

  let notificationsCreated = 0;
  for (const item of overdueCandidates) {
    const customerName = item.customerId?.companyName || 'Customer';
    const quoteNumber = item.quotationId?.quotationNumber || '';

    const created = await createNotificationSafe({
      recipientId: item.assignedTo,
      type: NOTIFICATION_TYPES.FOLLOWUP_OVERDUE,
      title: 'Overdue Follow-up Alert',
      message: `Follow-up for ${customerName}${quoteNumber ? ` (${quoteNumber})` : ''} is overdue.`,
      relatedModule: 'followUp',
      relatedId: item._id,
      dueDate: item.scheduledDate,
      dedupeKey: `overdue:${item._id}:${dayStamp}`,
    });

    if (created) notificationsCreated += 1;
  }

  return {
    markedCount: updateRes.modifiedCount,
    notificationsCreated,
  };
};

/**
 * Lists follow-ups with bucket filters (today/upcoming/pending/overdue/completed), search, and employee scoping.
 */
const listFollowUps = async ({ query = {}, user }) => {
  const { page, limit, skip, sort } = parsePagination(query, [
    'scheduledDate',
    'createdAt',
    'completedAt',
    'priority',
  ]);

  const todayStart = startOfDay();
  const todayEnd = endOfDay();

  const baseFilter = {};
  if (query.status) baseFilter.status = query.status;
  if (typeof query.isOverdue === 'boolean') baseFilter.isOverdue = query.isOverdue;
  if (query.priority) baseFilter.priority = query.priority;
  if (query.assignedTo && hasFullModuleAccess(user, 'followUps')) {
    baseFilter.assignedTo = query.assignedTo;
  }
  if (query.customerId) baseFilter.customerId = query.customerId;
  if (query.quotationId) baseFilter.quotationId = query.quotationId;
  if (query.leadId) baseFilter.leadId = query.leadId;
  if (query.followUpType === 'Quotation') {
    baseFilter.quotationId = { $ne: null };
  } else if (query.followUpType === 'General') {
    baseFilter.quotationId = null;
  }

  let completedMatch = null;
  if (query.bucket === 'today') {
    baseFilter.status = { $in: ACTIVE_FOLLOWUP_STATUSES };
    baseFilter.scheduledDate = { $gte: todayStart, $lte: todayEnd };
  } else if (query.bucket === 'upcoming') {
    baseFilter.status = { $in: ACTIVE_FOLLOWUP_STATUSES };
    baseFilter.scheduledDate = { $gt: todayEnd };
  } else if (query.bucket === 'pending') {
    baseFilter.status = { $in: ACTIVE_FOLLOWUP_STATUSES };
  } else if (query.bucket === 'overdue') {
    Object.assign(baseFilter, buildOverdueFollowUpFilter(todayStart));
  } else if (query.bucket === 'completed') {
    completedMatch = await buildCompletedFollowUpMatch(
      buildScopedFilter(user, 'followUps', baseFilter, OWNER_FIELDS)
    );
  }

  if (query.fromDate || query.toDate) {
    baseFilter.scheduledDate = baseFilter.scheduledDate || {};
    if (query.fromDate) baseFilter.scheduledDate.$gte = startOfDay(query.fromDate);
    if (query.toDate) baseFilter.scheduledDate.$lte = endOfDay(query.toDate);
  }

  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    const [matchingCustomers, matchingQuotes] = await Promise.all([
      Customer.find({ $or: [{ companyName: regex }, { contactPersonName: regex }] })
        .select('_id')
        .limit(200)
        .lean(),
      Quotation.find({ quotationNumber: regex }).select('_id').limit(200).lean(),
    ]);

    const searchClauses = [
      { purpose: regex },
      { notes: regex },
      { 'outcome.communicationNotes': regex },
      { 'outcome.customerResponse': regex },
    ];
    if (matchingCustomers.length > 0) {
      searchClauses.push({ customerId: { $in: matchingCustomers.map((c) => c._id) } });
    }
    if (matchingQuotes.length > 0) {
      searchClauses.push({ quotationId: { $in: matchingQuotes.map((q) => q._id) } });
    }

    if (baseFilter.$or) {
      baseFilter.$and = [{ $or: baseFilter.$or }, { $or: searchClauses }];
      delete baseFilter.$or;
    } else {
      baseFilter.$or = searchClauses;
    }
  }

  const baseScoped = buildScopedFilter(user, 'followUps', baseFilter, OWNER_FIELDS);
  const scopedFilter = completedMatch ? mergeFilters(baseScoped, completedMatch) : baseScoped;

  const [items, total] = await Promise.all([
    FollowUp.find(scopedFilter)
      .populate('customerId', 'customerCode companyName contactPersonName mobile email')
      .populate('quotationId', 'quotationNumber status grandTotal validityDate')
      .populate('leadId', 'leadCode category')
      .populate('assignedTo', 'name email designation')
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    FollowUp.countDocuments(scopedFilter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Returns the dedicated Follow-up Dashboard buckets (Today, Upcoming, Pending, Overdue, Completed).
 */
const getFollowUpDashboard = async ({ query = {}, user }) => {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();
  const upcomingHorizon = endOfDay(addDays(todayStart, 14));

  const baseFilter = {};
  if (query.assignedTo && hasFullModuleAccess(user, 'followUps')) {
    baseFilter.assignedTo = query.assignedTo;
  }

  const scopedBase = buildScopedFilter(user, 'followUps', baseFilter, OWNER_FIELDS);
  const combine = (extra) => mergeFilters(scopedBase, extra);
  const overdueMatch = buildOverdueFollowUpFilter(todayStart);
  const completedMatch = await buildCompletedFollowUpMatch(scopedBase);

  const populateQuery = (q) =>
    q
      .populate('customerId', 'customerCode companyName contactPersonName mobile email')
      .populate('quotationId', 'quotationNumber status grandTotal validityDate')
      .populate('leadId', 'leadCode category')
      .populate('assignedTo', 'name email designation')
      .lean();

  const [today, upcoming, overdue, recentlyCompleted, countsArr] = await Promise.all([
    populateQuery(
      FollowUp.find(
        combine({
          status: { $in: ACTIVE_FOLLOWUP_STATUSES },
          scheduledDate: { $gte: todayStart, $lte: todayEnd },
        })
      )
        .sort({ scheduledDate: 1 })
        .limit(25)
    ),
    populateQuery(
      FollowUp.find(
        combine({
          status: { $in: ACTIVE_FOLLOWUP_STATUSES },
          scheduledDate: { $gt: todayEnd, $lte: upcomingHorizon },
        })
      )
        .sort({ scheduledDate: 1 })
        .limit(25)
    ),
    populateQuery(FollowUp.find(combine(overdueMatch)).sort({ scheduledDate: 1 }).limit(25)),
    populateQuery(
      FollowUp.find(combine(completedMatch))
        .sort({ completedAt: -1, updatedAt: -1 })
        .limit(15)
    ),
    Promise.all([
      FollowUp.countDocuments(
        combine({
          status: { $in: ACTIVE_FOLLOWUP_STATUSES },
          scheduledDate: { $gte: todayStart, $lte: todayEnd },
        })
      ),
      FollowUp.countDocuments(
        combine({
          status: { $in: ACTIVE_FOLLOWUP_STATUSES },
          scheduledDate: { $gt: todayEnd },
        })
      ),
      FollowUp.countDocuments(combine({ status: { $in: ACTIVE_FOLLOWUP_STATUSES } })),
      FollowUp.countDocuments(combine(overdueMatch)),
      FollowUp.countDocuments(combine(completedMatch)),
    ]),
  ]);

  const [todayCount, upcomingCount, pendingCount, overdueCount, completedCount] = countsArr;

  return {
    counts: {
      todayCount,
      upcomingCount,
      pendingCount,
      overdueCount,
      completedCount,
    },
    today,
    upcoming,
    overdue,
    recentlyCompleted,
  };
};

/**
 * Fetches a single follow-up record with reschedule history and outcome details.
 */
const getFollowUpById = async ({ followUpId, user }) => {
  const followUp = await FollowUp.findById(followUpId)
    .populate('customerId', 'customerCode companyName contactPersonName mobile email')
    .populate('quotationId', 'quotationNumber status grandTotal validityDate')
    .populate('leadId', 'leadCode category companyName')
    .populate('assignedTo', 'name email designation')
    .populate('createdBy', 'name email')
    .populate('completedBy', 'name email')
    .populate('rescheduleHistory.rescheduledBy', 'name email')
    .populate('outcome.employeeResponsible', 'name email')
    .populate('outcome.nextFollowUpId', 'scheduledDate purpose status');

  assertRecordAccess(user, 'followUps', followUp, OWNER_FIELDS);
  return followUp;
};

/**
 * Schedules a new follow-up linked to a Customer and Quotation with duplicate & ownership checks.
 */
const scheduleFollowUp = async ({ payload, actor, reqMeta }) => {
  const hasQuotation = Boolean(payload.quotationId);
  const [customer, quotation] = await Promise.all([
    Customer.findById(payload.customerId),
    hasQuotation ? Quotation.findById(payload.quotationId) : Promise.resolve(null),
  ]);

  assertRecordAccess(actor, 'customers', customer, OWNER_FIELDS);
  if (hasQuotation) {
    assertRecordAccess(actor, 'quotations', quotation, OWNER_FIELDS);

    if (String(quotation.customerId) !== String(customer._id)) {
      throw ApiError.badRequest(
        'Selected quotation does not belong to the selected customer',
        [],
        'CUSTOMER_QUOTATION_MISMATCH'
      );
    }
  }

  const scheduledDate = new Date(payload.scheduledDate);
  await assertNoDuplicateActiveFollowUp({
    customerId: customer._id,
    quotationId: quotation?._id || null,
    scheduledDate,
    purpose: payload.purpose,
  });

  const assignedToId = await resolveActiveAssignee(
    payload.assignedTo || quotation?.assignedTo || customer.assignedTo,
    actor
  );

  const isAlreadyPastDue = scheduledDate < startOfDay();
  const leadId = payload.leadId || quotation?.leadId || customer.sourceLeadId || null;
  const followUpType = quotation ? 'Quotation' : 'General';

  const followUp = await FollowUp.create({
    customerId: customer._id,
    quotationId: quotation?._id || null,
    followUpType,
    leadId,
    assignedTo: assignedToId,
    createdBy: actor._id,
    scheduledDate,
    purpose: payload.purpose,
    notes: payload.notes || '',
    priority: payload.priority || FOLLOW_UP_PRIORITIES.MEDIUM,
    status: isAlreadyPastDue ? FOLLOW_UP_STATUSES.OVERDUE : FOLLOW_UP_STATUSES.PENDING,
    isOverdue: isAlreadyPastDue,
    overdueMarkedAt: isAlreadyPastDue ? new Date() : null,
  });

  if (quotation) {
    const now = new Date();
    await FollowUp.updateMany(
      {
        customerId: customer._id,
        quotationId: null,
        status: FOLLOW_UP_STATUSES.NEED_TO_SEND_QUOTATION,
      },
      {
        $set: {
          status: FOLLOW_UP_STATUSES.QUOTATION_SENT,
          isOverdue: false,
          completedBy: actor._id,
          completedAt: now,
          'outcome.quotationNumberSnapshot': quotation.quotationNumber,
          'outcome.customerResponse': `Quotation ${quotation.quotationNumber} follow-up scheduled`,
          'outcome.recordedAt': now,
        },
      }
    );
  }

  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.FOLLOW_UP,
    action: ACTIVITY_ACTIONS.SCHEDULE,
    entityId: followUp._id,
    entityRef: quotation?.quotationNumber || customer.customerCode || '',
    description: quotation
      ? `Scheduled quotation follow-up for ${customer.companyName} (${quotation.quotationNumber})`
      : `Scheduled follow-up for ${customer.companyName}`,
    metadata: { scheduledDate, priority: followUp.priority, followUpType },
    reqMeta,
  });

  return getFollowUpById({ followUpId: followUp._id, user: actor });
};

/**
 * Atomically records customer interaction outcome inside a transaction to prevent duplicate chaining.
 */
const recordFollowUpActivity = async ({ followUpId, payload, actor, reqMeta }) => {
  const initialFollowUp = await FollowUp.findById(followUpId);
  assertRecordAccess(actor, 'followUps', initialFollowUp, OWNER_FIELDS);

  if (
    initialFollowUp.status === FOLLOW_UP_STATUSES.COMPLETED ||
    initialFollowUp.status === FOLLOW_UP_STATUSES.CANCELLED
  ) {
    throw ApiError.badRequest(
      'This follow-up activity has already been closed',
      [],
      'FOLLOWUP_ALREADY_CLOSED'
    );
  }

  const auditEvents = [];

  await withTransaction(async (session) => {
    const queryOpts = session ? { session } : {};
    const now = new Date();
    const actualFollowUpDate = payload.followUpDate ? new Date(payload.followUpDate) : now;
    const nextStatus = resolveRecordedFollowUpStatus({
      followUpStatus: payload.followUpStatus,
      currentQuotationStatus: payload.currentQuotationStatus,
      currentStatus: initialFollowUp.status,
    });
    const isCompletedManually = nextStatus === FOLLOW_UP_STATUSES.COMPLETED;

    // Atomically lock/update the active follow-up so concurrent submissions cannot double-chain
    const lockedFollowUp = await FollowUp.findOneAndUpdate(
      { _id: initialFollowUp._id, status: { $in: ACTIVE_FOLLOWUP_STATUSES } },
      {
        $set: {
          status: nextStatus,
          isOverdue: false,
          ...(isCompletedManually ? { completedBy: actor._id, completedAt: now } : {}),
        },
      },
      { new: true, ...queryOpts }
    );

    if (!lockedFollowUp) {
      throw ApiError.badRequest(
        'This follow-up activity has already been closed',
        [],
        'FOLLOWUP_ALREADY_CLOSED'
      );
    }

    const [customer, quotation] = await Promise.all([
      Customer.findById(lockedFollowUp.customerId, null, queryOpts),
      lockedFollowUp.quotationId
        ? Quotation.findById(lockedFollowUp.quotationId, null, queryOpts)
        : Promise.resolve(null),
    ]);

    let recordedQuotationStatus = quotation?.status || null;
    if (
      quotation &&
      payload.currentQuotationStatus &&
      payload.currentQuotationStatus !== quotation.status
    ) {
      const prevQuoteStatus = quotation.status;
      quotation.status = payload.currentQuotationStatus;
      quotation.statusHistory.push({
        fromStatus: prevQuoteStatus,
        toStatus: payload.currentQuotationStatus,
        remarks:
          payload.quotationStatusRemarks ||
          `Updated during follow-up: ${payload.customerResponse}`,
        changedBy: actor._id,
        changedAt: now,
      });
      quotation.updatedBy = actor._id;
      await quotation.save(queryOpts);
      recordedQuotationStatus = quotation.status;

      if (['Sent', 'Follow-up Pending', 'Under Negotiation', 'Revised', 'Won', 'Lost'].includes(quotation.status)) {
        const closedQuoteReqStatus =
          quotation.status === 'Won'
            ? FOLLOW_UP_STATUSES.WON
            : quotation.status === 'Lost'
            ? FOLLOW_UP_STATUSES.LOST
            : FOLLOW_UP_STATUSES.QUOTATION_SENT;
        await FollowUp.updateMany(
          {
            customerId: quotation.customerId,
            quotationId: null,
            status: FOLLOW_UP_STATUSES.NEED_TO_SEND_QUOTATION,
          },
          {
            $set: {
              status: closedQuoteReqStatus,
              isOverdue: false,
              completedBy: actor._id,
              completedAt: now,
              'outcome.quotationNumberSnapshot': quotation.quotationNumber,
              'outcome.customerResponse': `Quotation ${quotation.quotationNumber} (${quotation.status})`,
              'outcome.recordedAt': now,
            },
          },
          queryOpts
        );
      }

      auditEvents.push({
        actor,
        module: ACTIVITY_MODULES.QUOTATION,
        action: ACTIVITY_ACTIONS.STATUS_CHANGE,
        entityId: quotation._id,
        entityRef: quotation.quotationNumber,
        description: `Changed quotation ${quotation.quotationNumber} status from ${prevQuoteStatus} to ${quotation.status} via follow-up`,
        reqMeta,
      });
    }

    if (lockedFollowUp.leadId) {
      const lead = await Lead.findById(lockedFollowUp.leadId, null, queryOpts);
      if (lead) {
        lead.lastFollowUpAt = actualFollowUpDate;
        if (payload.leadCategory && payload.leadCategory !== lead.category) {
          const prevCat = lead.category;
          lead.category = payload.leadCategory;
          lead.categoryHistory.push({
            fromCategory: prevCat,
            toCategory: payload.leadCategory,
            reason:
              payload.leadCategoryReason ||
              `Updated during follow-up for ${quotation?.quotationNumber || ''}`,
            changedBy: actor._id,
            changedAt: now,
          });

          auditEvents.push({
            actor,
            module: ACTIVITY_MODULES.LEAD,
            action: ACTIVITY_ACTIONS.CATEGORY_CHANGE,
            entityId: lead._id,
            entityRef: lead.leadCode,
            description: `Updated lead ${lead.leadCode} category from ${prevCat} to ${lead.category} via follow-up`,
            reqMeta,
          });
        }
        lead.updatedBy = actor._id;
        await lead.save(queryOpts);
      }
    }

    let chainedNextFollowUp = null;
    if (payload.nextFollowUpDate && customer) {
      const nextDate = new Date(payload.nextFollowUpDate);
      const nextPastDue = nextDate < startOfDay();
      const createdNextDocs = await FollowUp.create(
        [
          {
            customerId: customer._id,
            quotationId: quotation?._id || null,
            followUpType: quotation ? 'Quotation' : lockedFollowUp.followUpType || 'General',
            leadId: lockedFollowUp.leadId || null,
            assignedTo: lockedFollowUp.assignedTo,
            createdBy: actor._id,
            scheduledDate: nextDate,
            purpose:
              payload.nextFollowUpPurpose ||
              (quotation
                ? `Follow-up on ${quotation.quotationNumber}`
                : `Follow-up with ${customer.companyName}`),
            notes: payload.additionalRemarks || '',
            priority: payload.nextFollowUpPriority || lockedFollowUp.priority,
            status: nextPastDue ? FOLLOW_UP_STATUSES.OVERDUE : FOLLOW_UP_STATUSES.PENDING,
            isOverdue: nextPastDue,
            overdueMarkedAt: nextPastDue ? now : null,
          },
        ],
        queryOpts
      );
      chainedNextFollowUp = createdNextDocs[0];
    }

    lockedFollowUp.outcome = {
      followUpDate: actualFollowUpDate,
      customerNameSnapshot: customer?.companyName || '',
      quotationNumberSnapshot: quotation?.quotationNumber || '',
      employeeResponsible: actor._id,
      communicationNotes: payload.communicationNotes,
      customerResponse: payload.customerResponse,
      discussionDetails: payload.discussionDetails || '',
      quotationStatusAtTime: recordedQuotationStatus,
      nextFollowUpDate: payload.nextFollowUpDate ? new Date(payload.nextFollowUpDate) : null,
      nextFollowUpId: chainedNextFollowUp?._id || null,
      additionalRemarks: payload.additionalRemarks || '',
      recordedAt: now,
    };
    await lockedFollowUp.save(queryOpts);

    auditEvents.push({
      actor,
      module: ACTIVITY_MODULES.FOLLOW_UP,
      action: ACTIVITY_ACTIONS.RECORD_OUTCOME,
      entityId: lockedFollowUp._id,
      entityRef: quotation?.quotationNumber || '',
      description: `Recorded follow-up activity for ${customer?.companyName || 'Customer'}`,
      metadata: {
        customerResponse: payload.customerResponse,
        nextFollowUpId: chainedNextFollowUp?._id || null,
      },
      reqMeta,
    });
  });

  cacheService.bumpNamespace('dashboard');
  if (initialFollowUp.quotationId) {
    cacheService.delPrefix(`pdf:${initialFollowUp.quotationId}:`);
  }

  for (const event of auditEvents) {
    await recordActivity(event);
  }

  return getFollowUpById({ followUpId: initialFollowUp._id, user: actor });
};

/**
 * Reschedules an active or overdue follow-up while preserving reschedule history.
 */
const rescheduleFollowUp = async ({ followUpId, newDate, reason, actor, reqMeta }) => {
  const followUp = await FollowUp.findById(followUpId);
  assertRecordAccess(actor, 'followUps', followUp, OWNER_FIELDS);

  if (
    followUp.status === FOLLOW_UP_STATUSES.COMPLETED ||
    followUp.status === FOLLOW_UP_STATUSES.CANCELLED
  ) {
    throw ApiError.badRequest(
      'Completed or cancelled follow-ups cannot be rescheduled',
      [],
      'FOLLOWUP_ALREADY_CLOSED'
    );
  }

  const nextScheduled = new Date(newDate);
  const previousDate = followUp.scheduledDate;
  const isPastDue = nextScheduled < startOfDay();

  followUp.rescheduleHistory.push({
    previousDate,
    newDate: nextScheduled,
    reason: reason || '',
    rescheduledBy: actor._id,
    rescheduledAt: new Date(),
  });

  followUp.scheduledDate = nextScheduled;
  followUp.isOverdue = isPastDue;
  followUp.overdueMarkedAt = isPastDue ? new Date() : null;
  followUp.status = isPastDue ? FOLLOW_UP_STATUSES.OVERDUE : FOLLOW_UP_STATUSES.PENDING;
  await followUp.save();

  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.FOLLOW_UP,
    action: ACTIVITY_ACTIONS.RESCHEDULE,
    entityId: followUp._id,
    entityRef: '',
    description: `Rescheduled follow-up from ${toDayStamp(previousDate)} to ${toDayStamp(nextScheduled)}`,
    metadata: { previousDate, newDate: nextScheduled, reason },
    reqMeta,
  });

  return getFollowUpById({ followUpId: followUp._id, user: actor });
};

/**
 * Returns complete follow-up and status-change timeline for a specific quotation.
 */
const getQuotationFollowUpHistory = async ({ quotationId, user }) => {
  const quotation = await Quotation.findById(quotationId)
    .populate('statusHistory.changedBy', 'name email')
    .lean();

  assertRecordAccess(user, 'quotations', quotation, OWNER_FIELDS);

  const followUps = await FollowUp.find({ quotationId: quotation._id })
    .populate('assignedTo', 'name email designation')
    .populate('completedBy', 'name email')
    .populate('rescheduleHistory.rescheduledBy', 'name email')
    .sort({ scheduledDate: -1 })
    .lean();

  return {
    quotationId: quotation._id,
    quotationNumber: quotation.quotationNumber,
    currentStatus: quotation.status,
    statusHistory: quotation.statusHistory || [],
    followUps,
  };
};

module.exports = {
  syncOverdueFollowUps,
  listFollowUps,
  getFollowUpDashboard,
  getFollowUpById,
  scheduleFollowUp,
  recordFollowUpActivity,
  rescheduleFollowUp,
  getQuotationFollowUpHistory,
};
