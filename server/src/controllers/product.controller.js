const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const productService = require('../services/product.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const listProducts = asyncHandler(async (req, res) => {
  const result = await productService.listProducts(req.query);
  return ApiResponse.ok(res, result.items, 'Products fetched successfully', result.meta);
});

const listProductCategories = asyncHandler(async (_req, res) => {
  const categories = await productService.listProductCategories();
  return ApiResponse.ok(res, categories, 'Product categories fetched successfully');
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.params.id);
  return ApiResponse.ok(res, product, 'Product details fetched successfully');
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, product, 'Product created successfully');
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct({
    productId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, product, 'Product updated successfully');
});

const toggleProductStatus = asyncHandler(async (req, res) => {
  const product = await productService.toggleProductStatus({
    productId: req.params.id,
    isActive: req.body.isActive,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  const label = req.body.isActive ? 'activated' : 'deactivated';
  return ApiResponse.ok(res, product, `Product ${label} successfully`);
});

const uploadProductImages = asyncHandler(async (req, res) => {
  const product = await productService.addProductImages({
    productId: req.params.id,
    files: req.files,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  req.uploadedFilesCommitted = true;
  return ApiResponse.ok(res, product, 'Product photographs uploaded successfully');
});

const setPrimaryProductImage = asyncHandler(async (req, res) => {
  const product = await productService.setPrimaryProductImage({
    productId: req.params.id,
    imageId: req.params.imageId,
    actor: req.user,
  });
  return ApiResponse.ok(res, product, 'Primary product photograph updated successfully');
});

const removeProductImage = asyncHandler(async (req, res) => {
  const product = await productService.removeProductImage({
    productId: req.params.id,
    imageId: req.params.imageId,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, product, 'Product photograph removed successfully');
});

module.exports = {
  listProducts,
  listProductCategories,
  getProductById,
  createProduct,
  updateProduct,
  toggleProductStatus,
  uploadProductImages,
  setPrimaryProductImage,
  removeProductImage,
};

