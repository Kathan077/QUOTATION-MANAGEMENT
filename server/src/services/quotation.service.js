const mongoose = require('mongoose');
const Quotation = require('../models/Quotation.model');
const Customer = require('../models/Customer.model');
const Lead = require('../models/Lead.model');
const Product = require('../models/Product.model');
const Counter = require('../models/Counter.model');
const FollowUp = require('../models/FollowUp.model');
const {
  QUOTATION_STATUSES,
  FOLLOW_UP_STATUSES,
  ACTIVITY_MODULES,
  ACTIVITY_ACTIONS,
} = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { addDays, getFinancialYear, startOfDay, endOfDay } = require('../utils/dateHelper');
const { withTransaction } = require('../utils/dbHelper');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const { calculateQuotationTotals } = require('../utils/quotationCalculator');
const { buildScopedFilter, assertRecordAccess } = require('../middlewares/scope.middleware');
const { resolveActiveAssignee } = require('./user.service');
const { getCompanySettings } = require('./settings.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const OWNER_FIELDS = ['assignedTo', 'createdBy'];

const QUOTATION_PROGRESSED_STATUSES = [
  QUOTATION_STATUSES.SENT,
  QUOTATION_STATUSES.FOLLOW_UP_PENDING,
  QUOTATION_STATUSES.UNDER_NEGOTIATION,
  QUOTATION_STATUSES.REVISED,
  QUOTATION_STATUSES.WON,
  QUOTATION_STATUSES.LOST,
];

const syncNormalFollowUpsOnQuotationProgress = async ({ quotation, actor }) => {
  if (!quotation || !QUOTATION_PROGRESSED_STATUSES.includes(quotation.status)) return;
  const now = new Date();
  const targetStatus =
    quotation.status === QUOTATION_STATUSES.WON
      ? FOLLOW_UP_STATUSES.WON
      : quotation.status === QUOTATION_STATUSES.LOST
      ? FOLLOW_UP_STATUSES.LOST
      : FOLLOW_UP_STATUSES.QUOTATION_SENT;

  await FollowUp.updateMany(
    {
      customerId: quotation.customerId,
      quotationId: null,
      status: {
        $in: [
          FOLLOW_UP_STATUSES.PENDING,
          FOLLOW_UP_STATUSES.OVERDUE,
          FOLLOW_UP_STATUSES.NEED_TO_SEND_QUOTATION,
        ],
      },
    },
    {
      $set: {
        status: targetStatus,
        isOverdue: false,
        completedBy: actor._id,
        completedAt: now,
        'outcome.quotationNumberSnapshot': quotation.quotationNumber,
        'outcome.customerResponse': `Quotation ${quotation.quotationNumber} (${quotation.status})`,
        'outcome.recordedAt': now,
      },
    }
  );
};

const formatCustomerAddress = (address = {}) => {
  const parts = [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.pincode,
    address.country,
  ].filter(Boolean);
  return parts.join(', ');
};

const buildCustomerSnapshot = (customer) => ({
  companyName: customer.companyName || '',
  contactPersonName: customer.contactPersonName || '',
  mobile: customer.mobile || '',
  email: customer.email || '',
  address: formatCustomerAddress(customer.address),
  gstin: customer.businessDetails?.gstin || '',
});

const generateBaseQuotationNumber = async (settings, quotationDate = new Date()) => {
  const cfg = settings.quotationConfig || {};
  const prefix = (cfg.prefix || 'MTE/QTN').toUpperCase();
  const separator = cfg.separator || '/';
  const includeFY = cfg.includeFinancialYear !== false;
  const paddingDigits = cfg.paddingDigits || 4;

  const fy = includeFY ? getFinancialYear(quotationDate) : null;
  const counterKey = fy ? `QTN:${prefix}:${fy}` : `QTN:${prefix}`;
  const seq = await Counter.getNextSequence(counterKey);
  const paddedSeq = String(seq).padStart(paddingDigits, '0');

  return fy
    ? `${prefix}${separator}${fy}${separator}${paddedSeq}`
    : `${prefix}${separator}${paddedSeq}`;
};

/**
 * Resolves product snapshots for quotation line items in a single batched DB lookup.
 */
const resolveQuotationItems = async (rawItems = [], defaultGstRate = 18) => {
  const productIds = rawItems
    .map((item) => item.productId)
    .filter((id) => Boolean(id));

  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } }).lean()
    : [];
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  return rawItems.map((raw) => {
    const product = raw.productId ? productMap.get(String(raw.productId)) : null;
    if (raw.productId && !product) {
      throw ApiError.notFound(
        `Referenced product (${raw.productId}) was not found`,
        'PRODUCT_NOT_FOUND'
      );
    }

    const primaryImage =
      product?.images?.find((img) => img.isPrimary)?.url ||
      product?.images?.[0]?.url ||
      '';

    const includeImage = Boolean(raw.includeImage);
    const resolvedImageUrl = includeImage ? raw.imageUrl || primaryImage : '';

    return {
      productId: product ? product._id : null,
      productName: raw.productName || product.productName,
      productCode: raw.productCode !== undefined ? raw.productCode : product?.productCode || '',
      make: raw.make !== undefined ? raw.make : product?.make || '',
      hsnCode: raw.hsnCode !== undefined ? raw.hsnCode : product?.hsnCode || '',
      description: raw.description !== undefined ? raw.description : product?.description || '',
      includeImage,
      imageUrl: resolvedImageUrl,
      technicalSpecs:
        raw.technicalSpecs !== undefined
          ? raw.technicalSpecs
          : product?.technicalSpecs || [],
      quantity: raw.quantity,
      unit: raw.unit || product?.unit || 'Nos',
      unitPrice: raw.unitPrice !== undefined ? raw.unitPrice : product?.unitPrice ?? 0,
      discountType: raw.discountType,
      discountValue: raw.discountValue,
      gstRate:
        raw.gstRate !== undefined
          ? raw.gstRate
          : product?.gstRate !== undefined
          ? product.gstRate
          : defaultGstRate,
    };
  });
};

/**
 * Lists quotations with scope, search, status, date-range, and latest-revision filters.
 */
const listQuotations = async ({ query = {}, user }) => {
  const { page, limit, skip, sort } = parsePagination(query, [
    'quotationDate',
    'validityDate',
    'grandTotal',
    'createdAt',
    'quotationNumber',
  ]);

  const baseFilter = {};
  if (query.latestOnly === true) {
    baseFilter.isLatestRevision = true;
  }
  if (query.status) {
    baseFilter.status = query.status;
  }
  if (query.customerId) {
    baseFilter.customerId = query.customerId;
  }
  if (query.leadId) {
    baseFilter.leadId = query.leadId;
  }
  if (query.assignedTo) {
    baseFilter.assignedTo = query.assignedTo;
  }
  if (query.fromDate || query.toDate) {
    baseFilter.quotationDate = {};
    if (query.fromDate) baseFilter.quotationDate.$gte = startOfDay(query.fromDate);
    if (query.toDate) baseFilter.quotationDate.$lte = endOfDay(query.toDate);
  }
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    baseFilter.$or = [
      { quotationNumber: regex },
      { baseQuotationNumber: regex },
      { 'customerSnapshot.companyName': regex },
      { 'customerSnapshot.contactPersonName': regex },
    ];
  }

  const scopedFilter = buildScopedFilter(user, 'quotations', baseFilter, OWNER_FIELDS);

  const [items, total] = await Promise.all([
    Quotation.find(scopedFilter)
      .populate('customerId', 'customerCode companyName contactPersonName mobile email')
      .populate('leadId', 'leadCode category')
      .populate('assignedTo', 'name email designation')
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Quotation.countDocuments(scopedFilter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Fetches a full quotation document along with its revision family and linked follow-ups.
 */
const getQuotationById = async ({ quotationId, user }) => {
  const quotation = await Quotation.findById(quotationId)
    .populate(
      'customerId',
      'customerCode companyName contactPersonName mobile email address businessDetails'
    )
    .populate('leadId', 'leadCode category companyName')
    .populate('assignedTo', 'name email designation phone')
    .populate('createdBy', 'name email')
    .populate('statusHistory.changedBy', 'name email')
    .lean();

  assertRecordAccess(user, 'quotations', quotation, OWNER_FIELDS);

  const [revisions, followUps] = await Promise.all([
    Quotation.find({ quotationGroupId: quotation.quotationGroupId })
      .select(
        'quotationNumber revisionNumber status grandTotal quotationDate isLatestRevision createdAt revisionNotes'
      )
      .sort({ revisionNumber: -1 })
      .lean(),
    FollowUp.find({ quotationId: quotation._id })
      .populate('assignedTo', 'name email')
      .sort({ scheduledDate: -1 })
      .lean(),
  ]);

  return {
    ...quotation,
    revisions,
    followUps,
  };
};

/**
 * Creates a brand-new quotation (Revision 0) with atomic reference number and authoritative GST totals.
 */
const createQuotation = async ({ payload, actor, reqMeta }) => {
  const [customer, settings] = await Promise.all([
    Customer.findById(payload.customerId),
    getCompanySettings(),
  ]);

  assertRecordAccess(actor, 'customers', customer, OWNER_FIELDS);

  if (payload.leadId) {
    const leadExists = await Lead.exists({ _id: payload.leadId });
    if (!leadExists) {
      throw ApiError.notFound('Referenced lead not found', 'LEAD_NOT_FOUND');
    }
  }

  const assignedToId = await resolveActiveAssignee(
    payload.assignedTo || customer.assignedTo,
    actor
  );

  const cfg = settings.quotationConfig || {};
  const quotationDate = payload.quotationDate ? new Date(payload.quotationDate) : new Date();
  const validityDate = payload.validityDate
    ? new Date(payload.validityDate)
    : addDays(quotationDate, cfg.defaultValidityDays || 30);

  const resolvedItems = await resolveQuotationItems(
    payload.items,
    cfg.defaultGstRate ?? 18
  );

  const calculated = calculateQuotationTotals({
    items: resolvedItems,
    overallDiscountType: payload.overallDiscountType,
    overallDiscountValue: payload.overallDiscountValue,
    additionalCharges: payload.additionalCharges,
    taxType: payload.taxType || cfg.defaultTaxType,
    roundToNearestRupee: payload.roundToNearestRupee,
  });

  const baseQuotationNumber = await generateBaseQuotationNumber(settings, quotationDate);
  const initialStatus = payload.status || QUOTATION_STATUSES.DRAFT;

  const quotation = await Quotation.create({
    quotationGroupId: new mongoose.Types.ObjectId(),
    baseQuotationNumber,
    revisionNumber: 0,
    quotationNumber: baseQuotationNumber,
    parentQuotationId: null,
    isLatestRevision: true,
    customerId: customer._id,
    leadId: payload.leadId || customer.sourceLeadId || null,
    customerSnapshot: buildCustomerSnapshot(customer),
    quotationDate,
    validityDate,
    subject: payload.subject || '',
    ...calculated,
    paymentTerms:
      payload.paymentTerms !== undefined
        ? payload.paymentTerms
        : cfg.defaultPaymentTerms || '',
    deliveryTerms:
      payload.deliveryTerms !== undefined
        ? payload.deliveryTerms
        : cfg.defaultDeliveryTerms || '',
    termsAndConditions:
      payload.termsAndConditions !== undefined
        ? payload.termsAndConditions
        : cfg.defaultTermsAndConditions || '',
    internalNotes: payload.internalNotes || '',
    status: initialStatus,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: initialStatus,
        remarks: 'Quotation created',
        changedBy: actor._id,
        changedAt: new Date(),
      },
    ],
    assignedTo: assignedToId,
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  if (QUOTATION_PROGRESSED_STATUSES.includes(initialStatus)) {
    await syncNormalFollowUpsOnQuotationProgress({ quotation, actor });
  }

  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.QUOTATION,
    action: ACTIVITY_ACTIONS.CREATE,
    entityId: quotation._id,
    entityRef: quotation.quotationNumber,
    description: `Created quotation ${quotation.quotationNumber} for ${customer.companyName}`,
    metadata: { grandTotal: quotation.grandTotal, status: quotation.status },
    reqMeta,
  });

  return getQuotationById({ quotationId: quotation._id, user: actor });
};

/**
 * Updates an existing Draft quotation in place without altering historical sent/revised quotes.
 */
const updateQuotation = async ({ quotationId, payload, actor, reqMeta }) => {
  const quotation = await Quotation.findById(quotationId);
  assertRecordAccess(actor, 'quotations', quotation, OWNER_FIELDS);

  if (quotation.status !== QUOTATION_STATUSES.DRAFT) {
    throw ApiError.badRequest(
      'Only Draft quotations can be edited directly. Create a revised quotation instead.',
      [],
      'QUOTATION_NOT_EDITABLE'
    );
  }

  const settings = await getCompanySettings();
  const cfg = settings.quotationConfig || {};

  if (payload.customerId && String(payload.customerId) !== String(quotation.customerId)) {
    const newCustomer = await Customer.findById(payload.customerId);
    assertRecordAccess(actor, 'customers', newCustomer, OWNER_FIELDS);
    quotation.customerId = newCustomer._id;
    quotation.customerSnapshot = buildCustomerSnapshot(newCustomer);
  }

  if (payload.leadId !== undefined) {
    if (payload.leadId) {
      const leadExists = await Lead.exists({ _id: payload.leadId });
      if (!leadExists) throw ApiError.notFound('Referenced lead not found', 'LEAD_NOT_FOUND');
    }
    quotation.leadId = payload.leadId || null;
  }

  if (payload.assignedTo !== undefined) {
    quotation.assignedTo = await resolveActiveAssignee(payload.assignedTo, actor);
  }
  if (payload.quotationDate !== undefined) quotation.quotationDate = new Date(payload.quotationDate);
  if (payload.validityDate !== undefined) quotation.validityDate = new Date(payload.validityDate);
  if (payload.subject !== undefined) quotation.subject = payload.subject;
  if (payload.paymentTerms !== undefined) quotation.paymentTerms = payload.paymentTerms;
  if (payload.deliveryTerms !== undefined) quotation.deliveryTerms = payload.deliveryTerms;
  if (payload.termsAndConditions !== undefined) {
    quotation.termsAndConditions = payload.termsAndConditions;
  }
  if (payload.internalNotes !== undefined) quotation.internalNotes = payload.internalNotes;

  const itemsToCalculate = payload.items
    ? await resolveQuotationItems(payload.items, cfg.defaultGstRate ?? 18)
    : quotation.items.map((item) => item.toObject());

  const calculated = calculateQuotationTotals({
    items: itemsToCalculate,
    overallDiscountType:
      payload.overallDiscountType !== undefined
        ? payload.overallDiscountType
        : quotation.overallDiscountType,
    overallDiscountValue:
      payload.overallDiscountValue !== undefined
        ? payload.overallDiscountValue
        : quotation.overallDiscountValue,
    additionalCharges:
      payload.additionalCharges !== undefined
        ? payload.additionalCharges
        : quotation.additionalCharges.map((c) => c.toObject()),
    taxType: payload.taxType || quotation.taxType,
    roundToNearestRupee: payload.roundToNearestRupee ?? quotation.roundOff !== 0,
  });

  Object.assign(quotation, calculated);
  quotation.updatedBy = actor._id;
  await quotation.save();

  cacheService.delPrefix(`pdf:${quotation._id}:`);
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.QUOTATION,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: quotation._id,
    entityRef: quotation.quotationNumber,
    description: `Updated draft quotation ${quotation.quotationNumber}`,
    metadata: { grandTotal: quotation.grandTotal },
    reqMeta,
  });

  return getQuotationById({ quotationId: quotation._id, user: actor });
};

/**
 * Atomically creates a new Revision (R1, R2...) inside a MongoDB transaction while preserving prior versions.
 */
const reviseQuotation = async ({ quotationId, payload, actor, reqMeta }) => {
  const sourceQuotation = await Quotation.findById(quotationId);
  assertRecordAccess(actor, 'quotations', sourceQuotation, OWNER_FIELDS);

  if (sourceQuotation.status === QUOTATION_STATUSES.DRAFT) {
    throw ApiError.badRequest(
      'Draft quotations can be edited directly without creating a revision',
      [],
      'CANNOT_REVISE_DRAFT'
    );
  }

  if (!sourceQuotation.isLatestRevision || sourceQuotation.status === QUOTATION_STATUSES.REVISED) {
    throw ApiError.conflict(
      'Only the latest active quotation revision can be revised. Please refresh and revise the latest version.',
      'QUOTATION_ALREADY_REVISED'
    );
  }

  const [customer, settings] = await Promise.all([
    Customer.findById(sourceQuotation.customerId).lean(),
    getCompanySettings(),
  ]);

  const cfg = settings.quotationConfig || {};
  const quotationDate = payload.quotationDate ? new Date(payload.quotationDate) : new Date();
  const validityDate = payload.validityDate
    ? new Date(payload.validityDate)
    : addDays(quotationDate, cfg.defaultValidityDays || 30);

  const resolvedItems = await resolveQuotationItems(
    payload.items,
    cfg.defaultGstRate ?? 18
  );

  const calculated = calculateQuotationTotals({
    items: resolvedItems,
    overallDiscountType: payload.overallDiscountType,
    overallDiscountValue: payload.overallDiscountValue,
    additionalCharges: payload.additionalCharges,
    taxType: payload.taxType || sourceQuotation.taxType,
    roundToNearestRupee: payload.roundToNearestRupee,
  });

  const assignedToId = payload.assignedTo
    ? await resolveActiveAssignee(payload.assignedTo, actor)
    : sourceQuotation.assignedTo;

  const newStatus = payload.status || QUOTATION_STATUSES.DRAFT;

  const revisedQuotation = await withTransaction(async (session) => {
    const queryOpts = session ? { session } : {};
    const activeSource = await Quotation.findOne(
      { _id: sourceQuotation._id, isLatestRevision: true },
      null,
      queryOpts
    );

    if (!activeSource) {
      throw ApiError.conflict(
        'This quotation has already been revised. Please refresh and revise the latest version.',
        'QUOTATION_ALREADY_REVISED'
      );
    }

    const nextRevisionNumber = activeSource.revisionNumber + 1;
    const revisedQuotationNumber = `${activeSource.baseQuotationNumber}-R${nextRevisionNumber}`;
    const previousStatus = activeSource.status;

    const updateOps = {
      $set: {
        isLatestRevision: false,
        updatedBy: actor._id,
        ...(previousStatus !== QUOTATION_STATUSES.REVISED
          ? { status: QUOTATION_STATUSES.REVISED }
          : {}),
      },
    };

    if (previousStatus !== QUOTATION_STATUSES.REVISED) {
      updateOps.$push = {
        statusHistory: {
          fromStatus: previousStatus,
          toStatus: QUOTATION_STATUSES.REVISED,
          remarks: `Superseded by ${revisedQuotationNumber}`,
          changedBy: actor._id,
          changedAt: new Date(),
        },
      };
    }

    const flipped = await Quotation.findOneAndUpdate(
      { _id: activeSource._id, isLatestRevision: true },
      updateOps,
      { new: true, ...queryOpts }
    );

    if (!flipped) {
      throw ApiError.conflict(
        'Quotation was revised concurrently. Please refresh and try again.',
        'QUOTATION_ALREADY_REVISED'
      );
    }

    try {
      const createdDocs = await Quotation.create(
        [
          {
            quotationGroupId: sourceQuotation.quotationGroupId,
            baseQuotationNumber: sourceQuotation.baseQuotationNumber,
            revisionNumber: nextRevisionNumber,
            quotationNumber: revisedQuotationNumber,
            parentQuotationId: sourceQuotation._id,
            isLatestRevision: true,
            revisionNotes: payload.revisionNotes || '',
            customerId: sourceQuotation.customerId,
            leadId:
              payload.leadId !== undefined ? payload.leadId || null : sourceQuotation.leadId || null,
            customerSnapshot: customer
              ? buildCustomerSnapshot(customer)
              : sourceQuotation.customerSnapshot,
            quotationDate,
            validityDate,
            subject:
              payload.subject !== undefined ? payload.subject : sourceQuotation.subject || '',
            ...calculated,
            paymentTerms:
              payload.paymentTerms !== undefined
                ? payload.paymentTerms
                : sourceQuotation.paymentTerms,
            deliveryTerms:
              payload.deliveryTerms !== undefined
                ? payload.deliveryTerms
                : sourceQuotation.deliveryTerms,
            termsAndConditions:
              payload.termsAndConditions !== undefined
                ? payload.termsAndConditions
                : sourceQuotation.termsAndConditions,
            internalNotes:
              payload.internalNotes !== undefined
                ? payload.internalNotes
                : sourceQuotation.internalNotes,
            status: newStatus,
            statusHistory: [
              {
                fromStatus: null,
                toStatus: newStatus,
                remarks: `Created revision R${nextRevisionNumber} from ${sourceQuotation.quotationNumber}`,
                changedBy: actor._id,
                changedAt: new Date(),
              },
            ],
            assignedTo: assignedToId,
            createdBy: actor._id,
            updatedBy: actor._id,
          },
        ],
        queryOpts
      );
      return createdDocs[0];
    } catch (error) {
      if (error.code === 11000) {
        throw ApiError.conflict(
          'A concurrent revision was already created for this quotation. Please refresh.',
          'REVISION_CONFLICT'
        );
      }
      throw error;
    }
  });

  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.QUOTATION,
    action: ACTIVITY_ACTIONS.REVISE,
    entityId: revisedQuotation._id,
    entityRef: revisedQuotation.quotationNumber,
    description: `Created revision ${revisedQuotation.quotationNumber} from ${sourceQuotation.quotationNumber}`,
    metadata: {
      parentQuotationId: sourceQuotation._id,
      revisionNumber: revisedQuotation.revisionNumber,
      grandTotal: revisedQuotation.grandTotal,
    },
    reqMeta,
  });

  return getQuotationById({ quotationId: revisedQuotation._id, user: actor });
};

/**
 * Transitions a quotation across the 9 defined statuses and logs the audit history.
 */
const updateQuotationStatus = async ({ quotationId, status, remarks, actor, reqMeta }) => {
  const quotation = await Quotation.findById(quotationId);
  assertRecordAccess(actor, 'quotations', quotation, OWNER_FIELDS);

  const previousStatus = quotation.status;
  if (previousStatus === status) {
    return getQuotationById({ quotationId: quotation._id, user: actor });
  }

  quotation.status = status;
  quotation.statusHistory.push({
    fromStatus: previousStatus,
    toStatus: status,
    remarks: remarks || '',
    changedBy: actor._id,
    changedAt: new Date(),
  });
  quotation.updatedBy = actor._id;
  await quotation.save();

  if (QUOTATION_PROGRESSED_STATUSES.includes(status)) {
    await syncNormalFollowUpsOnQuotationProgress({ quotation, actor });
  }

  if (status === QUOTATION_STATUSES.WON || status === QUOTATION_STATUSES.LOST) {
    const targetFollowUpStatus =
      status === QUOTATION_STATUSES.WON ? FOLLOW_UP_STATUSES.WON : FOLLOW_UP_STATUSES.LOST;
    await FollowUp.updateMany(
      {
        quotationId: quotation._id,
        status: {
          $in: [
            FOLLOW_UP_STATUSES.PENDING,
            FOLLOW_UP_STATUSES.OVERDUE,
            FOLLOW_UP_STATUSES.NEGOTIATION,
            FOLLOW_UP_STATUSES.ON_HOLD,
          ],
        },
      },
      {
        $set: {
          status: targetFollowUpStatus,
          isOverdue: false,
          completedBy: actor._id,
          completedAt: new Date(),
        },
      }
    );
  }

  cacheService.delPrefix(`pdf:${quotation._id}:`);
  cacheService.bumpNamespace('dashboard');

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.QUOTATION,
    action: ACTIVITY_ACTIONS.STATUS_CHANGE,
    entityId: quotation._id,
    entityRef: quotation.quotationNumber,
    description: `Changed quotation ${quotation.quotationNumber} status from ${previousStatus} to ${status}`,
    metadata: { fromStatus: previousStatus, toStatus: status, remarks },
    reqMeta,
  });

  return getQuotationById({ quotationId: quotation._id, user: actor });
};

/**
 * Retrieves all revisions in a quotation family ordered from newest to original.
 */
const getQuotationRevisions = async ({ quotationId, user }) => {
  const quotation = await Quotation.findById(quotationId);
  assertRecordAccess(user, 'quotations', quotation, OWNER_FIELDS);

  return Quotation.find({ quotationGroupId: quotation.quotationGroupId })
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email')
    .sort({ revisionNumber: -1 })
    .lean();
};

module.exports = {
  listQuotations,
  getQuotationById,
  createQuotation,
  updateQuotation,
  reviseQuotation,
  updateQuotationStatus,
  getQuotationRevisions,
};
