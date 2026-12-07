const express = require('express');
const productController = require('../controllers/product.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { enforceIdempotency } = require('../middlewares/idempotency.middleware');
const { handleUpload } = require('../middlewares/upload.middleware');
const { productImageUpload } = require('../config/upload');
const {
  productIdParamSchema,
  productImageParamSchema,
  listProductsSchema,
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
} = require('../validators/product.validator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/categories',
  requirePermission('products', 'view'),
  productController.listProductCategories
);

router.get(
  '/',
  requirePermission('products', 'view'),
  validate(listProductsSchema),
  productController.listProducts
);

router.post(
  '/',
  requirePermission('products', 'create'),
  validate(createProductSchema),
  enforceIdempotency,
  productController.createProduct
);

router.get(
  '/:id',
  requirePermission('products', 'view'),
  validate(productIdParamSchema),
  productController.getProductById
);

router.put(
  '/:id',
  requirePermission('products', 'edit'),
  validate(updateProductSchema),
  productController.updateProduct
);

router.patch(
  '/:id/status',
  requirePermission('products', 'edit'),
  validate(updateProductStatusSchema),
  productController.toggleProductStatus
);

router.post(
  '/:id/images',
  requireAnyPermission([
    ['products', 'create'],
    ['products', 'edit'],
  ]),
  validate(productIdParamSchema),
  handleUpload(productImageUpload.array('images', 8)),
  productController.uploadProductImages
);

router.patch(
  '/:id/images/:imageId/primary',
  requirePermission('products', 'edit'),
  validate(productImageParamSchema),
  productController.setPrimaryProductImage
);

router.delete(
  '/:id/images/:imageId',
  requirePermission('products', 'edit'),
  validate(productImageParamSchema),
  productController.removeProductImage
);

module.exports = router;

