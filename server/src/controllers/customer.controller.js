const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const customerService = require('../services/customer.service');
const { extractRequestMeta } = require('../services/activityLog.service');

const listCustomers = asyncHandler(async (req, res) => {
  const result = await customerService.listCustomers({
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(res, result.items, 'Customers fetched successfully', result.meta);
});

const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById({
    customerId: req.params.id,
    user: req.user,
  });
  return ApiResponse.ok(res, customer, 'Customer details fetched successfully');
});

const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer({
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.created(res, customer, 'Customer created successfully');
});

const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer({
    customerId: req.params.id,
    payload: req.body,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  return ApiResponse.ok(res, customer, 'Customer updated successfully');
});

const toggleCustomerStatus = asyncHandler(async (req, res) => {
  const customer = await customerService.toggleCustomerStatus({
    customerId: req.params.id,
    isActive: req.body.isActive,
    actor: req.user,
    reqMeta: extractRequestMeta(req),
  });
  const label = req.body.isActive ? 'activated' : 'deactivated';
  return ApiResponse.ok(res, customer, `Customer ${label} successfully`);
});

const getCustomerQuotations = asyncHandler(async (req, res) => {
  const result = await customerService.getCustomerQuotations({
    customerId: req.params.id,
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(
    res,
    result.items,
    'Customer quotation history fetched successfully',
    result.meta
  );
});

const getCustomerFollowUps = asyncHandler(async (req, res) => {
  const result = await customerService.getCustomerFollowUps({
    customerId: req.params.id,
    query: req.query,
    user: req.user,
  });
  return ApiResponse.ok(
    res,
    result.items,
    'Customer follow-up history fetched successfully',
    result.meta
  );
});

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  toggleCustomerStatus,
  getCustomerQuotations,
  getCustomerFollowUps,
};

