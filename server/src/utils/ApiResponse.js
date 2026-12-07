/**
 * Standardized API success envelope returned by all backend endpoints.
 */
class ApiResponse {
  constructor(statusCode, data = null, message = 'Success', meta = null) {
    this.success = statusCode >= 200 && statusCode < 400;
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
    if (meta !== null && meta !== undefined) {
      this.meta = meta;
    }
    this.timestamp = new Date().toISOString();
  }

  static ok(res, data = null, message = 'Success', meta = null) {
    return res.status(200).json(new ApiResponse(200, data, message, meta));
  }

  static created(res, data = null, message = 'Created successfully', meta = null) {
    return res.status(201).json(new ApiResponse(201, data, message, meta));
  }
}

module.exports = ApiResponse;

