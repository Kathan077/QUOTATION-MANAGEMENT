import axiosInstance from './axiosInstance';

const createIdempotencyKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `cust-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const customerApi = {
  getCustomers: async (params = {}) => {
    const { data } = await axiosInstance.get('/customers', { params });
    return data;
  },
  getCustomerById: async (id) => {
    const { data } = await axiosInstance.get(`/customers/${id}`);
    return data.data;
  },
  createCustomer: async (payload, idempotencyKey = createIdempotencyKey()) => {
    const { data } = await axiosInstance.post('/customers', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
  updateCustomer: async (id, payload) => {
    const { data } = await axiosInstance.put(`/customers/${id}`, payload);
    return data.data;
  },
  toggleCustomerStatus: async (id, isActive) => {
    const { data } = await axiosInstance.patch(`/customers/${id}/status`, { isActive });
    return data.data;
  },
  getCustomerQuotations: async (id, params = {}) => {
    const { data } = await axiosInstance.get(`/customers/${id}/quotations`, { params });
    return data;
  },
  getCustomerFollowUps: async (id, params = {}) => {
    const { data } = await axiosInstance.get(`/customers/${id}/follow-ups`, { params });
    return data;
  },
};
