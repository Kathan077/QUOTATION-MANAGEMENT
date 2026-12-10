import axiosInstance from './axiosInstance';

const createIdempotencyKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `prod-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const productApi = {
  getProducts: async (params = {}) => {
    const { data } = await axiosInstance.get('/products', { params });
    return data;
  },
  getCategories: async () => {
    const { data } = await axiosInstance.get('/products/categories');
    return data.data;
  },
  getProductById: async (id) => {
    const { data } = await axiosInstance.get(`/products/${id}`);
    return data.data;
  },
  createProduct: async (payload, idempotencyKey = createIdempotencyKey()) => {
    const { data } = await axiosInstance.post('/products', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
  updateProduct: async (id, payload) => {
    const { data } = await axiosInstance.put(`/products/${id}`, payload);
    return data.data;
  },
  toggleProductStatus: async (id, isActive) => {
    const { data } = await axiosInstance.patch(`/products/${id}/status`, { isActive });
    return data.data;
  },
  uploadProductImages: async (id, files) => {
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append('images', file);
    });
    const { data } = await axiosInstance.post(`/products/${id}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },
  setPrimaryImage: async (id, imageId) => {
    const { data } = await axiosInstance.patch(`/products/${id}/images/${imageId}/primary`);
    return data.data;
  },
  deleteImage: async (id, imageId) => {
    const { data } = await axiosInstance.delete(`/products/${id}/images/${imageId}`);
    return data.data;
  },
};
