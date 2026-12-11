const Customer = require('../models/Customer.model');
const Lead = require('../models/Lead.model');
const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const {
  LEAD_CATEGORIES,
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
} = require('../utils/dbHelper');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const { buildScopedFilter, assertRecordAccess } = require('../middlewares/scope.middleware');
const { resolveActiveAssignee } = require('./user.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const OWNER_FIELDS = ['assignedTo', 'createdBy'];

const assertNoDuplicateCustomer = async ({ companyName, mobile, gstin }) => {
  const normGstin = gstin ? String(gstin).trim().toUpperCase() : '';
  if (normGstin) {
    const existingByGstin = await Customer.findOne({
      isActive: true,
      'businessDetails.gstin': normGstin,
    })
      .select('_id customerCode companyName')
      .lean();

    if (existingByGstin) {
      throw new ApiError(
        409,
        `Customer ${existingByGstin.companyName} (${existingByGstin.customerCode}) already exists with GSTIN ${normGstin}`,
        [{ existingCustomerId: existingByGstin._id, customerCode: existingByGstin.customerCode }],
        'CUSTOMER_ALREADY_EXISTS'
      );
    }
  }

  const normCompany = normalizeText(companyName);
  const normMob = normalizeMobile(mobile);
  if (!normCompany || !normMob) return;

  const candidates = await Customer.find({
    isActive: true,
    companyName: { $regex: `^${escapeRegex(companyName.trim())}$`, $options: 'i' },
  })
    .select('_id customerCode companyName mobile')
    .limit(20)
    .lean();

  const duplicate = candidates.find(
    (c) => normalizeText(c.companyName) === normCompany && normalizeMobile(c.mobile) === normMob
  );

  if (duplicate) {
    throw new ApiError(
      409,
      `Customer ${duplicate.companyName} (${duplicate.customerCode}) with this mobile number already exists`,
      [{ existingCustomerId: duplicate._id, customerCode: duplicate.customerCode }],
      'CUSTOMER_ALREADY_EXISTS'
    );
  }
};

/**
 * Lists customers scoped to the user's permissions with search and filters.
 */
const syncUnlinkedLeadsToCustomers = async (actorId) => {
  const unlinkedLeads = await Lead.find({
    isArchived: false,
    convertedCustomerId: null,
  }).limit(50);

  if (!unlinkedLeads.length) return;

  for (const lead of unlinkedLeads) {
    let customer = await Customer.findOne({ sourceLeadId: lead._id });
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

    if (!customer) {
      const customerCode = await generateSequenceCode('CUSTOMER', 'CUST');
      customer = await Customer.create({
        customerCode,
        companyName: lead.companyName,
        contactPersonName: lead.contactPersonName,
        mobile: lead.mobile,
        alternateMobile: lead.alternateMobile || '',
        email: lead.email || '',
        address: {
          line1: lead.address?.line1 || '',
          line2: '',
          city: lead.address?.city || '',
          state: lead.address?.state || '',
          stateCode: '',
          pincode: lead.address?.pincode || '',
          country: lead.address?.country || 'India',
        },
        additionalInfo: lead.notes || '',
        assignedTo: lead.assignedTo || actorId,
        sourceLeadId: lead._id,
        createdBy: lead.createdBy || actorId,
        updatedBy: lead.updatedBy || actorId,
      });
    }

    lead.convertedCustomerId = customer._id;
    await lead.save();
  }
};

const listCustomers = async ({ query = {}, user }) => {
  await syncUnlinkedLeadsToCustomers(user._id);
  const { page, limit, skip, sort } = parsePagination(query, [
    'companyName',
    'contactPersonName',
    'createdAt',
    'updatedAt',
  ]);

  const baseFilter = {};
  if (typeof query.isActive === 'boolean') {
    baseFilter.isActive = query.isActive;
  }
  if (query.assignedTo) {
    baseFilter.assignedTo = query.assignedTo;
  }
  if (query.city) {
    baseFilter['address.city'] = { $regex: escapeRegex(query.city.trim()), $options: 'i' };
  }
  if (query.state) {
    baseFilter['address.state'] = { $regex: escapeRegex(query.state.trim()), $options: 'i' };
  }
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    baseFilter.$or = [
      { companyName: regex },
      { contactPersonName: regex },
      { mobile: regex },
      { email: regex },
      { customerCode: regex },
      { 'businessDetails.gstin': regex },
    ];
  }

  const scopedFilter = buildScopedFilter(user, 'customers', baseFilter, OWNER_FIELDS);

  const [items, total] = await Promise.all([
    Customer.find(scopedFilter)
      .populate('assignedTo', 'name email designation')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Customer.countDocuments(scopedFilter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Fetches a single customer record with access check and linked activity counts.
 */
const getCustomerById = async ({ customerId, user }) => {
  const customer = await Customer.findById(customerId)
    .populate('assignedTo', 'name email designation')
    .populate('createdBy', 'name email')
    .populate('sourceLeadId', 'leadCode category source')
    .lean();

  assertRecordAccess(user, 'customers', customer, OWNER_FIELDS);

  const [quotationsCount, followUpsCount] = await Promise.all([
    Quotation.countDocuments({ customerId: customer._id }),
    FollowUp.countDocuments({ customerId: customer._id }),
  ]);

  return {
    ...customer,
    summary: {
      quotationsCount,
      followUpsCount,
    },
  };
};

/**
 * Creates a new customer record with duplicate prevention and audit logging.
 */
const syncCustomerToLead = async ({ customer, actor }) => {
  if (!customer) return null;

  const addressPayload = {
    line1: customer.address?.line1 || '',
    city: customer.address?.city || '',
    state: customer.address?.state || '',
    pincode: customer.address?.pincode || '',
    country: customer.address?.country || 'India',
  };

  let lead = null;
  if (customer.sourceLeadId) {
    lead = await Lead.findById(customer.sourceLeadId);
  }
  if (!lead) {
    lead = await Lead.findOne({ convertedCustomerId: customer._id });
  }
  if (!lead) {
    const normCompany = normalizeText(customer.companyName);
    const normMob = normalizeMobile(customer.mobile);
    if (normCompany && normMob) {
      const candidates = await Lead.find({
        isArchived: false,
        convertedCustomerId: null,
        companyName: { $regex: `^${escapeRegex(customer.companyName.trim())}$`, $options: 'i' },
      }).limit(20);
      lead =
        candidates.find(
          (l) => normalizeText(l.companyName) === normCompany && normalizeMobile(l.mobile) === normMob
        ) || null;
    }
  }

  if (lead) {
    lead.companyName = customer.companyName;
    lead.contactPersonName = customer.contactPersonName;
    lead.mobile = customer.mobile;
    lead.alternateMobile = customer.alternateMobile || '';
    lead.email = customer.email || '';
    mergeSubdocument(lead, 'address', addressPayload);
    lead.assignedTo = customer.assignedTo || lead.assignedTo;
    if (!lead.convertedCustomerId) {
      lead.convertedCustomerId = customer._id;
    }
    lead.updatedBy = actor._id;
    await lead.save();
  } else {
    const leadCode = await generateSequenceCode('LEAD', 'LEAD');
    lead = await Lead.create({
      leadCode,
      companyName: customer.companyName,
      contactPersonName: customer.contactPersonName,
      mobile: customer.mobile,
      alternateMobile: customer.alternateMobile || '',
      email: customer.email || '',
      address: addressPayload,
      source: 'Direct Inquiry',
      category: LEAD_CATEGORIES.NEW,
      categoryHistory: [
        {
          fromCategory: null,
          toCategory: LEAD_CATEGORIES.NEW,
          reason: 'Auto-synced from Customer entry',
          changedBy: actor._id,
          changedAt: new Date(),
        },
      ],
      assignedTo: customer.assignedTo || actor._id,
      notes: customer.additionalInfo || '',
      convertedCustomerId: customer._id,
      createdBy: customer.createdBy || actor._id,
      updatedBy: actor._id,
    });
  }

  if (!customer.sourceLeadId || String(customer.sourceLeadId) !== String(lead._id)) {
    customer.sourceLeadId = lead._id;
    await customer.save();
  }

  return lead;
};

const createCustomer = async ({ payload, actor, reqMeta }) => {
  if (!payload.allowDuplicate) {
    await assertNoDuplicateCustomer({
      companyName: payload.companyName,
      mobile: payload.mobile,
      gstin: payload.businessDetails?.gstin,
    });
  }

  const assignedToId = await resolveActiveAssignee(payload.assignedTo, actor);
  const customerCode = await generateSequenceCode('CUSTOMER', 'CUST');

  const customer = await Customer.create({
    customerCode,
    companyName: payload.companyName,
    contactPersonName: payload.contactPersonName,
    mobile: payload.mobile,
    alternateMobile: payload.alternateMobile || '',
    email: payload.email || '',
    address: payload.address || {},
    businessDetails: payload.businessDetails || {},
    additionalInfo: payload.additionalInfo || '',
    assignedTo: assignedToId,
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  await syncCustomerToLead({ customer, actor });

  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.CUSTOMER,
    action: ACTIVITY_ACTIONS.CREATE,
    entityId: customer._id,
    entityRef: customer.customerCode,
    description: `Created customer ${customer.companyName} (${customer.customerCode})`,
    reqMeta,
  });

  return Customer.findById(customer._id).populate('assignedTo', 'name email designation');
};

/**
 * Updates customer details cleanly while preserving omitted nested address/business fields.
 */
const updateCustomer = async ({ customerId, payload, actor, reqMeta }) => {
  const customer = await Customer.findById(customerId);
  assertRecordAccess(actor, 'customers', customer, OWNER_FIELDS);

  assignDefinedFields(customer, payload, [
    'companyName',
    'contactPersonName',
    'mobile',
    'alternateMobile',
    'email',
    'additionalInfo',
  ]);

  if (payload.address) mergeSubdocument(customer, 'address', payload.address);
  if (payload.businessDetails) {
    mergeSubdocument(customer, 'businessDetails', payload.businessDetails);
  }

  if (payload.assignedTo !== undefined) {
    customer.assignedTo = await resolveActiveAssignee(payload.assignedTo, actor);
  }

  customer.updatedBy = actor._id;
  await customer.save();
  await syncCustomerToLead({ customer, actor });
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.CUSTOMER,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: customer._id,
    entityRef: customer.customerCode,
    description: `Updated customer ${customer.companyName}`,
    metadata: { updatedFields: Object.keys(payload) },
    reqMeta,
  });

  return Customer.findById(customer._id).populate('assignedTo', 'name email designation');
};

/**
 * Activates or deactivates a customer without removing historical quotations or follow-ups.
 */
const toggleCustomerStatus = async ({ customerId, isActive, actor, reqMeta }) => {
  const customer = await Customer.findById(customerId);
  assertRecordAccess(actor, 'customers', customer, OWNER_FIELDS);

  customer.isActive = isActive;
  customer.updatedBy = actor._id;
  await customer.save();
  await syncCustomerToLead({ customer, actor });
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.CUSTOMER,
    action: isActive ? ACTIVITY_ACTIONS.ACTIVATE : ACTIVITY_ACTIONS.DEACTIVATE,
    entityId: customer._id,
    entityRef: customer.customerCode,
    description: `${isActive ? 'Activated' : 'Deactivated'} customer ${customer.companyName}`,
    reqMeta,
  });

  return customer;
};

/**
 * Retrieves quotation history linked to a customer.
 */
const getCustomerQuotations = async ({ customerId, query = {}, user }) => {
  const customer = await Customer.findById(customerId);
  assertRecordAccess(user, 'customers', customer, OWNER_FIELDS);

  const { page, limit, skip } = parsePagination(query, ['createdAt', 'quotationDate']);
  const filter = { customerId: customer._id };

  const [items, total] = await Promise.all([
    Quotation.find(filter)
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Quotation.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Retrieves follow-up activities linked to a customer.
 */
const getCustomerFollowUps = async ({ customerId, query = {}, user }) => {
  const customer = await Customer.findById(customerId);
  assertRecordAccess(user, 'customers', customer, OWNER_FIELDS);

  const { page, limit, skip } = parsePagination(query, ['scheduledDate', 'createdAt']);
  const filter = { customerId: customer._id };

  const [items, total] = await Promise.all([
    FollowUp.find(filter)
      .populate('assignedTo', 'name email')
      .populate('quotationId', 'quotationNumber status grandTotal')
      .sort({ scheduledDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FollowUp.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  toggleCustomerStatus,
  getCustomerQuotations,
  getCustomerFollowUps,
};
