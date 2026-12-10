import axiosInstance from './axiosInstance';

const createIdempotencyKey = (prefix = 'lead') =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const leadApi = {
  getLeads: async (params = {}) => {
    const { data } = await axiosInstance.get('/leads', { params });
    return data;
  },
  getLeadById: async (id) => {
    const { data } = await axiosInstance.get(`/leads/${id}`);
    return data.data;
  },
  createLead: async (payload, idempotencyKey = createIdempotencyKey('lead')) => {
    const { data } = await axiosInstance.post('/leads', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
  updateLead: async (id, payload) => {
    const { data } = await axiosInstance.put(`/leads/${id}`, payload);
    return data.data;
  },
  assignLead: async (id, assignedTo) => {
    const { data } = await axiosInstance.patch(`/leads/${id}/assign`, { assignedTo });
    return data.data;
  },
  updateLeadCategory: async (id, category, reason = '') => {
    const { data } = await axiosInstance.patch(`/leads/${id}/category`, { category, reason });
    return data.data;
  },
  convertLead: async (id, payload = {}, idempotencyKey = createIdempotencyKey('convert')) => {
    const { data } = await axiosInstance.post(`/leads/${id}/convert`, payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
};
