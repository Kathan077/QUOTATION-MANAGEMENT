const Customer = require('../models/Customer.model');
const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const { ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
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
const listCustomers = async ({ query = {}, user }) => {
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
