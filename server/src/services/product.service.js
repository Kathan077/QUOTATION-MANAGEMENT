const Product = require('../models/Product.model');
const { ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { generateSequenceCode, assignDefinedFields } = require('../utils/dbHelper');
const { parsePagination, buildPaginationMeta, escapeRegex } = require('../utils/pagination');
const { uploadFile, removeStoredFile } = require('./storage.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const PRODUCT_CATEGORIES_CACHE_KEY = 'products:categories';
const PRODUCT_CATEGORIES_TTL_MS = 5 * 60 * 1000;

/**
 * Lists products with search, category filter, and active status filtering.
 */
const listProducts = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query, [
    'productName',
    'productCode',
    'unitPrice',
    'category',
    'createdAt',
  ]);

  const filter = {};
  if (typeof query.isActive === 'boolean') {
    filter.isActive = query.isActive;
  }
  if (query.category) {
    filter.category = { $regex: `^${escapeRegex(query.category.trim())}$`, $options: 'i' };
  }
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    filter.$or = [
      { productName: regex },
      { productCode: regex },
      { hsnCode: regex },
      { category: regex },
      { description: regex },
    ];
  }

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

/**
 * Returns sorted distinct product categories for filter dropdowns (cached).
 */
const listProductCategories = async () => {
  return cacheService.getOrSet(
    PRODUCT_CATEGORIES_CACHE_KEY,
    PRODUCT_CATEGORIES_TTL_MS,
    async () => {
      const categories = await Product.distinct('category', { isActive: true });
      return categories.filter(Boolean).sort((a, b) => a.localeCompare(b));
    }
  );
};

/**
 * Fetches a single product by ID.
 */
const getProductById = async (productId) => {
  const product = await Product.findById(productId)
    .populate('createdBy', 'name email')
    .populate('updatedBy', 'name email');

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  return product;
};

/**
 * Creates a new product with specifications and pricing metadata.
 */
const createProduct = async ({ payload, actor, reqMeta }) => {
  const resolvedCode = payload.productCode
    ? payload.productCode.trim().toUpperCase()
    : await generateSequenceCode('PRODUCT', 'PROD');

  const duplicate = await Product.findOne({ productCode: resolvedCode });
  if (duplicate) {
    throw ApiError.conflict(
      `Product code '${resolvedCode}' already exists`,
      'PRODUCT_CODE_EXISTS'
    );
  }

  const product = await Product.create({
    productName: payload.productName,
    productCode: resolvedCode,
    hsnCode: payload.hsnCode || '',
    category: payload.category || 'General',
    description: payload.description || '',
    technicalSpecs: payload.technicalSpecs || [],
    unitPrice: payload.unitPrice,
    unit: payload.unit || 'Nos',
    gstRate: payload.gstRate ?? 18,
    additionalInfo: payload.additionalInfo || '',
    isActive: payload.isActive ?? true,
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.PRODUCT,
    action: ACTIVITY_ACTIONS.CREATE,
    entityId: product._id,
    entityRef: product.productCode,
    description: `Created product ${product.productName} (${product.productCode})`,
    reqMeta,
  });

  cacheService.del(PRODUCT_CATEGORIES_CACHE_KEY);

  return product;
};

/**
 * Updates product details, pricing, and technical specifications.
 */
const updateProduct = async ({ productId, payload, actor, reqMeta }) => {
  const product = await Product.findById(productId);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  if (payload.productCode && payload.productCode.toUpperCase() !== product.productCode) {
    const duplicate = await Product.findOne({
      productCode: payload.productCode.toUpperCase(),
      _id: { $ne: product._id },
    });
    if (duplicate) {
      throw ApiError.conflict(
        `Product code '${payload.productCode.toUpperCase()}' already exists`,
        'PRODUCT_CODE_EXISTS'
      );
    }
    product.productCode = payload.productCode.toUpperCase();
  }

  assignDefinedFields(product, payload, [
    'productName',
    'hsnCode',
    'category',
    'description',
    'technicalSpecs',
    'unitPrice',
    'unit',
    'gstRate',
    'additionalInfo',
    'isActive',
  ]);

  product.updatedBy = actor._id;
  await product.save();
  cacheService.del(PRODUCT_CATEGORIES_CACHE_KEY);

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.PRODUCT,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: product._id,
    entityRef: product.productCode,
    description: `Updated product ${product.productName} (${product.productCode})`,
    metadata: { updatedFields: Object.keys(payload) },
    reqMeta,
  });

  return product;
};

/**
 * Activates or deactivates a product without impacting historical quotation snapshots.
 */
const toggleProductStatus = async ({ productId, isActive, actor, reqMeta }) => {
  const product = await Product.findById(productId);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  product.isActive = isActive;
  product.updatedBy = actor._id;
  await product.save();
  cacheService.del(PRODUCT_CATEGORIES_CACHE_KEY);

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.PRODUCT,
    action: isActive ? ACTIVITY_ACTIONS.ACTIVATE : ACTIVITY_ACTIONS.DEACTIVATE,
    entityId: product._id,
    entityRef: product.productCode,
    description: `${isActive ? 'Activated' : 'Deactivated'} product ${product.productName}`,
    reqMeta,
  });

  return product;
};

/**
 * Attaches one or more uploaded photographs to a product.
 */
const addProductImages = async ({ productId, files, actor, reqMeta }) => {
  if (!Array.isArray(files) || files.length === 0) {
    throw ApiError.badRequest('At least one product image file is required', [], 'IMAGES_REQUIRED');
  }

  const product = await Product.findById(productId);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const hasPrimary = product.images.some((img) => img.isPrimary);

  const uploadedMetas = await Promise.all(files.map((file) => uploadFile('products', file)));

  uploadedMetas.forEach((meta, index) => {
    product.images.push({
      url: meta.url,
      filename: meta.filename,
      caption: '',
      isPrimary: !hasPrimary && index === 0,
    });
  });

  product.updatedBy = actor._id;
  await product.save();

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.PRODUCT,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: product._id,
    entityRef: product.productCode,
    description: `Uploaded ${files.length} photograph(s) for ${product.productName}`,
    reqMeta,
  });

  return product;
};

/**
 * Sets one of the product's existing photographs as the primary thumbnail.
 */
const setPrimaryProductImage = async ({ productId, imageId, actor }) => {
  const product = await Product.findById(productId);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const targetImage = product.images.id(imageId);
  if (!targetImage) {
    throw ApiError.notFound('Product image not found');
  }

  product.images.forEach((img) => {
    img.isPrimary = String(img._id) === String(imageId);
  });
  product.updatedBy = actor._id;
  await product.save();

  return product;
};

/**
 * Deletes a photograph from a product and removes the underlying stored file.
 */
const removeProductImage = async ({ productId, imageId, actor, reqMeta }) => {
  const product = await Product.findById(productId);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const targetImage = product.images.id(imageId);
  if (!targetImage) {
    throw ApiError.notFound('Product image not found');
  }

  const removedUrl = targetImage.url;
  const wasPrimary = targetImage.isPrimary;

  product.images.pull(imageId);

  if (wasPrimary && product.images.length > 0) {
    product.images[0].isPrimary = true;
  }

  product.updatedBy = actor._id;
  await product.save();

  await removeStoredFile(removedUrl);

  await recordActivity({
    actor,
    module: ACTIVITY_MODULES.PRODUCT,
    action: ACTIVITY_ACTIONS.UPDATE,
    entityId: product._id,
    entityRef: product.productCode,
    description: `Removed photograph from product ${product.productName}`,
    reqMeta,
  });

  return product;
};

module.exports = {
  listProducts,
  listProductCategories,
  getProductById,
  createProduct,
  updateProduct,
  toggleProductStatus,
  addProductImages,
  setPrimaryProductImage,
  removeProductImage,
};

