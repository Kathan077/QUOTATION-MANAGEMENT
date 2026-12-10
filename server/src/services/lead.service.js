const Lead = require('../models/Lead.model');
const Customer = require('../models/Customer.model');
const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const {
  LEAD_CATEGORIES,
  LEAD_CATEGORY_LIST,
  NOTIFICATION_TYPES,
  ACTIVITY_MODULES,
  ACTIVITY_ACTIONS,
} = require('../config/constants');
const ApiError = require('../utils/ApiError');
const {
  generateSequenceCode,
  assignDefinedFields,
  mergeSubdocument,
  normalizeText,
  normalizeMobile,
  withTransaction,
} = require('../utils/dbHelper');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const { buildScopedFilter, assertRecordAccess } = require('../middlewares/scope.middleware');
const { resolveActiveAssignee } = require('./user.service');
const { createNotificationSafe } = require('./notification.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const OWNER_FIELDS = ['assignedTo', 'createdBy'];

const notifyLeadAssignee = async ({ lead, assigneeId, actor }) => {
  if (!assigneeId || String(assigneeId) === String(actor._id)) {
    return;
  }

  await createNotificationSafe({
    recipientId: assigneeId,
    type: NOTIFICATION_TYPES.LEAD_ASSIGNED,
    title: 'New Lead Assigned',
    message: `${actor.name} assigned lead ${lead.companyName} (${lead.leadCode}) to you.`,
    relatedModule: 'lead',
    relatedId: lead._id,
  });
};

const syncLeadToCustomer = async ({ lead, actor }) => {
  if (!lead) return null;

  const addressPayload = {
    line1: lead.address?.line1 || '',
    line2: '',
    city: lead.address?.city || '',
    state: lead.address?.state || '',
    stateCode: '',
    pincode: lead.address?.pincode || '',
    country: lead.address?.country || 'India',
  };

  let customer = null;
  if (lead.convertedCustomerId) {
    customer = await Customer.findById(lead.convertedCustomerId);
  }

  if (!customer) {
    customer = await Customer.findOne({ sourceLeadId: lead._id });
  }

  if (!customer) {
    const normCompany = normalizeText(lead.companyName);
    const normMob = normalizeMobile(lead.mobile);
    if (normCompany && normMob) {
      const candidates = await Customer.find({
        isActive: true,
        companyName: { $regex: `^${escapeRegex(lead.companyName.trim())}$`, $options: 'i' },
      }).limit(20);
      customer =
        candidates.find(
          (c) => normalizeText(c.companyName) === normCompany && normalizeMobile(c.mobile) === normMob
        ) || null;
    }
  }

  if (customer) {
    customer.companyName = lead.companyName;
    customer.contactPersonName = lead.contactPersonName;
    customer.mobile = lead.mobile;
    customer.alternateMobile = lead.alternateMobile || '';
    customer.email = lead.email || '';
    mergeSubdocument(customer, 'address', addressPayload);
    customer.assignedTo = lead.assignedTo || customer.assignedTo;
    customer.updatedBy = actor._id;
    await customer.save();
  } else {
    const customerCode = await generateSequenceCode('CUSTOMER', 'CUST');
    customer = await Customer.create({
      customerCode,
      companyName: lead.companyName,
      contactPersonName: lead.contactPersonName,
      mobile: lead.mobile,
      alternateMobile: lead.alternateMobile || '',
      email: lead.email || '',
      address: addressPayload,
      additionalInfo: lead.notes || '',
      assignedTo: lead.assignedTo || actor._id,
      sourceLeadId: lead._id,
      createdBy: lead.createdBy || actor._id,
      updatedBy: actor._id,
    });
  }

  if (!lead.convertedCustomerId || String(lead.convertedCustomerId) !== String(customer._id)) {
    lead.convertedCustomerId = customer._id;
    await lead.save();
  }

  return customer;
};

const assertNoDuplicateActiveLead = async ({ companyName, mobile }) => {
  const normCompany = normalizeText(companyName);
  const normMob = normalizeMobile(mobile);
  if (!normCompany || !normMob) return;

  const candidates = await Lead.find({
    isArchived: false,
    category: { $nin: [LEAD_CATEGORIES.CONVERTED, LEAD_CATEGORIES.LOST] },
    companyName: { $regex: `^${escapeRegex(companyName.trim())}$`, $options: 'i' },
  })
    .select('_id leadCode companyName mobile category')
    .limit(20)
    .lean();

  const duplicate = candidates.find(
    (l) => normalizeText(l.companyName) === normCompany && normalizeMobile(l.mobile) === normMob
  );

  if (duplicate) {
    throw new ApiError(
      409,
      `An active lead (${duplicate.leadCode}) for ${duplicate.companyName} with this mobile number already exists`,
      [{ existingLeadId: duplicate._id, leadCode: duplicate.leadCode }],
      'LEAD_ALREADY_EXISTS'
    );
  }
};

/**
 * Lists leads scoped to the user's permissions along with category summary counts.
 */
const listLeads = async ({ query = {}, user }) => {
  const { page, limit, skip, sort } = parsePagination(query, [
    'companyName',
    'category',
    'estimatedValue',
    'lastFollowUpAt',
    'createdAt',
    'updatedAt',
  ]);

  const baseFilter = {};
  if (typeof query.isArchived === 'boolean') {
    baseFilter.isArchived = query.isArchived;
  } else {
    baseFilter.isArchived = false;
  }

  if (query.category) {
    baseFilter.category = query.category;
  }
  if (query.assignedTo) {
    baseFilter.assignedTo = query.assignedTo;
  }
  if (query.source) {
    baseFilter.source = { $regex: escapeRegex(query.source.trim()), $options: 'i' };
  }
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    baseFilter.$or = [
      { companyName: regex },
      { contactPersonName: regex },
      { mobile: regex },
      { email: regex },
      { leadCode: regex },
    ];
  }

  const scopedFilter = buildScopedFilter(user, 'leads', baseFilter, OWNER_FIELDS);
  const summaryBase = { isArchived: baseFilter.isArchived };
  const scopedSummaryFilter = buildScopedFilter(user, 'leads', summaryBase, OWNER_FIELDS);

  const [items, total, categoryAgg] = await Promise.all([
    Lead.find(scopedFilter)
      .populate('assignedTo', 'name email designation')
      .populate('convertedCustomerId', 'customerCode companyName')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Lead.countDocuments(scopedFilter),
    Lead.aggregate([
      { $match: scopedSummaryFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);

  const categorySummary = Object.fromEntries(LEAD_CATEGORY_LIST.map((cat) => [cat, 0]));
  for (const row of categoryAgg) {
    if (row._id && Object.prototype.hasOwnProperty.call(categorySummary, row._id)) {
      categorySummary[row._id] = row.count;
    }
  }

  return {
    items,
    categorySummary,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Fetches a single lead with category history, linked quotations, and follow-up timeline.
 */
const getLeadById = async ({ leadId, user }) => {
  const lead = await Lead.findById(leadId)
    .populate('assignedTo', 'name email designation')
    .populate('createdBy', 'name email')
    .populate('convertedCustomerId', 'customerCode companyName')
    .populate('categoryHistory.changedBy', 'name email')
    .lean();

  assertRecordAccess(user, 'leads', lead, OWNER_FIELDS);

  const [quotations, followUps] = await Promise.all([
    Quotation.find({ leadId: lead._id })
      .select('quotationNumber status grandTotal quotationDate isLatestRevision')
      .sort({ createdAt: -1 })
      .lean(),
    FollowUp.find({ leadId: lead._id })
      .populate('assignedTo', 'name email')
      .sort({ scheduledDate: -1 })
      .lean(),
  ]);

  return {
    ...lead,
    linkedQuotations: quotations,
    linkedFollowUps: followUps,
  };
};

/**
 * Creates a new lead with duplicate guard and initial category tracking.
 */
const createLead = async ({ payload, actor, reqMeta }) => {
  if (!payload.allowDuplicate) {
    await assertNoDuplicateActiveLead({
      companyName: payload.companyName,
      mobile: payload.mobile,
    });
  }

  const assignedToId = await resolveActiveAssignee(payload.assignedTo, actor);
  const leadCode = await generateSequenceCode('LEAD', 'LEAD');
  const initialCategory = payload.category || LEAD_CATEGORIES.NEW;

  const lead = await Lead.create({
    leadCode,
    companyName: payload.companyName,
    contactPersonName: payload.contactPersonName,
    mobile: payload.mobile,
    alternateMobile: payload.alternateMobile || '',
    email: payload.email || '',
    address: payload.address || {},
    source: payload.source || 'Direct Inquiry',
    requirementSummary: payload.requirementSummary || '',
    estimatedValue: payload.estimatedValue || 0,
    category: initialCategory,
    categoryHistory: [
      {
        fromCategory: null,
        toCategory: initialCategory,
        reason: 'Lead created',
        changedBy: actor._id,
        changedAt: new Date(),
      },
    ],
    assignedTo: assignedToId,
    notes: payload.notes || '',
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  await syncLeadToCustomer({ lead, actor });

  cacheService.bumpNamespace('dashboard');
  await notifyLeadAssignee({ lead, assigneeId: assignedToId, actor });

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.LEAD,
    action: ACTIVITY_ACTIONS.CREATE,
    entityId: lead._id,
    entityRef: lead.leadCode,
    description: `Created lead ${lead.companyName} (${lead.leadCode}) as ${lead.category}`,
    reqMeta,
  });

  return Lead.findById(lead._id).populate('assignedTo', 'name email designation');
};

/**
 * Updates lead details and records category transitions if category changes.
 */
const updateLead = async ({ leadId, payload, actor, reqMeta }) => {
  const lead = await Lead.findById(leadId);
  assertRecordAccess(actor, 'leads', lead, OWNER_FIELDS);

  assignDefinedFields(lead, payload, [
    'companyName',
    'contactPersonName',
    'mobile',
    'alternateMobile',
    'email',
    'source',
    'requirementSummary',
    'estimatedValue',
    'notes',
    'isArchived',
  ]);

  if (payload.address) mergeSubdocument(lead, 'address', payload.address);

  if (payload.category && payload.category !== lead.category) {
    const previous = lead.category;
    lead.category = payload.category;
    lead.categoryHistory.push({
      fromCategory: previous,
      toCategory: payload.category,
      reason: payload.categoryChangeReason || 'Category updated during lead edit',
      changedBy: actor._id,
      changedAt: new Date(),
    });
  }

  lead.updatedBy = actor._id;
  await lead.save();
  await syncLeadToCustomer({ lead, actor });
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.LEAD,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: lead._id,
    entityRef: lead.leadCode,
    description: `Updated lead ${lead.companyName} (${lead.leadCode})`,
    metadata: { updatedFields: Object.keys(payload) },
    reqMeta,
  });

  return Lead.findById(lead._id).populate('assignedTo', 'name email designation');
};

/**
 * Assigns or reassigns a lead to an active employee.
 */
const assignLead = async ({ leadId, assignedTo, actor, reqMeta }) => {
  const lead = await Lead.findById(leadId);
  assertRecordAccess(actor, 'leads', lead, OWNER_FIELDS);

  const targetUserId = await resolveActiveAssignee(assignedTo, actor);
  const changed = String(lead.assignedTo) !== String(targetUserId);

  lead.assignedTo = targetUserId;
  lead.updatedBy = actor._id;
  await lead.save();
  await syncLeadToCustomer({ lead, actor });
  cacheService.bumpNamespace('dashboard');

  if (changed) {
    await notifyLeadAssignee({ lead, assigneeId: targetUserId, actor });
  }

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.LEAD,
    action: ACTIVITY_ACTIONS.ASSIGN,
    entityId: lead._id,
    entityRef: lead.leadCode,
    description: `Assigned lead ${lead.companyName} (${lead.leadCode})`,
    metadata: { assignedTo: targetUserId },
    reqMeta,
  });

  return Lead.findById(lead._id).populate('assignedTo', 'name email designation');
};

/**
 * Updates lead category (e.g. Hot -> Cold) while preserving all historical data.
 */
const updateLeadCategory = async ({ leadId, category, reason, actor, reqMeta }) => {
  const lead = await Lead.findById(leadId);
  assertRecordAccess(actor, 'leads', lead, OWNER_FIELDS);

  if (lead.category === category) {
    return Lead.findById(lead._id).populate('assignedTo', 'name email designation');
  }

  const previous = lead.category;
  lead.category = category;
  lead.categoryHistory.push({
    fromCategory: previous,
    toCategory: category,
    reason: reason || '',
    changedBy: actor._id,
    changedAt: new Date(),
  });
  lead.updatedBy = actor._id;
  await lead.save();
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.LEAD,
    action: ACTIVITY_ACTIONS.CATEGORY_CHANGE,
    entityId: lead._id,
    entityRef: lead.leadCode,
    description: `Moved lead ${lead.leadCode} from ${previous} to ${category}`,
    metadata: { fromCategory: previous, toCategory: category, reason },
    reqMeta,
  });

  return Lead.findById(lead._id)
    .populate('assignedTo', 'name email designation')
    .populate('categoryHistory.changedBy', 'name email');
};

/**
 * Atomically converts a Lead into a Customer record inside a MongoDB transaction to prevent duplicate conversions.
 */
const convertLeadToCustomer = async ({ leadId, payload = {}, actor, reqMeta }) => {
  const existingLead = await Lead.findById(leadId);
  assertRecordAccess(actor, 'leads', existingLead, OWNER_FIELDS);

  if (existingLead.category === LEAD_CATEGORIES.CONVERTED) {
    throw ApiError.conflict(
      'This lead has already been converted to a customer',
      'LEAD_ALREADY_CONVERTED'
    );
  }

  const assignedToId = payload.assignedTo
    ? await resolveActiveAssignee(payload.assignedTo, actor)
    : existingLead.assignedTo || actor._id;

  const { convertedLead, createdCustomer } = await withTransaction(async (session) => {
    const queryOpts = session ? { session } : {};
    const now = new Date();

    const mergedAddress = {
      line1: existingLead.address?.line1 || '',
      line2: '',
      city: existingLead.address?.city || '',
      state: existingLead.address?.state || '',
      stateCode: '',
      pincode: existingLead.address?.pincode || '',
      country: existingLead.address?.country || 'India',
      ...(payload.address || {}),
    };

    let createdCust = existingLead.convertedCustomerId
      ? await Customer.findById(existingLead.convertedCustomerId, null, queryOpts)
      : null;

    if (createdCust) {
      createdCust.companyName = existingLead.companyName;
      createdCust.contactPersonName = existingLead.contactPersonName;
      createdCust.mobile = existingLead.mobile;
      createdCust.alternateMobile = existingLead.alternateMobile || '';
      createdCust.email = existingLead.email || '';
      mergeSubdocument(createdCust, 'address', mergedAddress);
      if (payload.businessDetails) {
        mergeSubdocument(createdCust, 'businessDetails', payload.businessDetails);
      }
      if (payload.additionalInfo) {
        createdCust.additionalInfo = payload.additionalInfo;
      }
      createdCust.assignedTo = assignedToId;
      createdCust.updatedBy = actor._id;
      await createdCust.save(queryOpts);
    } else {
      const customerCode = await generateSequenceCode('CUSTOMER', 'CUST', 4, session);
      try {
        const createdDocs = await Customer.create(
          [
            {
              customerCode,
              companyName: existingLead.companyName,
              contactPersonName: existingLead.contactPersonName,
              mobile: existingLead.mobile,
              alternateMobile: existingLead.alternateMobile || '',
              email: existingLead.email || '',
              address: mergedAddress,
              businessDetails: payload.businessDetails || {},
              additionalInfo: payload.additionalInfo || existingLead.notes || '',
              assignedTo: assignedToId,
              sourceLeadId: existingLead._id,
              createdBy: actor._id,
              updatedBy: actor._id,
            },
          ],
          queryOpts
        );
        createdCust = createdDocs[0];
      } catch (error) {
        if (error.code === 11000) {
          throw ApiError.conflict(
            'This lead has already been converted to a customer',
            'LEAD_ALREADY_CONVERTED'
          );
        }
        throw error;
      }
    }

    const updatedLead = await Lead.findOneAndUpdate(
      { _id: existingLead._id, category: { $ne: LEAD_CATEGORIES.CONVERTED } },
      {
        $set: {
          category: LEAD_CATEGORIES.CONVERTED,
          convertedCustomerId: createdCust._id,
          convertedAt: now,
          updatedBy: actor._id,
        },
        $push: {
          categoryHistory: {
            fromCategory: existingLead.category,
            toCategory: LEAD_CATEGORIES.CONVERTED,
            reason: `Converted to Customer (${createdCust.customerCode})`,
            changedBy: actor._id,
            changedAt: now,
          },
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedLead) {
      throw ApiError.conflict(
        'This lead has already been converted to a customer',
        'LEAD_ALREADY_CONVERTED'
      );
    }

    return { convertedLead: updatedLead, createdCustomer: createdCust };
  });

  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.LEAD,
    action: ACTIVITY_ACTIONS.CONVERT,
    entityId: convertedLead._id,
    entityRef: convertedLead.leadCode,
    description: `Converted lead ${convertedLead.leadCode} to customer ${createdCustomer.customerCode}`,
    metadata: {
      customerId: createdCustomer._id,
      customerCode: createdCustomer.customerCode,
    },
    reqMeta,
  });

  return {
    lead: await Lead.findById(convertedLead._id).populate('assignedTo', 'name email designation'),
    customer: await Customer.findById(createdCustomer._id).populate(
      'assignedTo',
      'name email designation'
    ),
  };
};

module.exports = {
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  assignLead,
  updateLeadCategory,
  convertLeadToCustomer,
};
