import axiosInstance from './axiosInstance';

const createIdempotencyKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `fu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const followUpApi = {
  getDashboard: async (params = {}) => {
    const { data } = await axiosInstance.get('/follow-ups/dashboard', { params });
    return data.data;
  },
  getFollowUps: async (params = {}) => {
    const { data } = await axiosInstance.get('/follow-ups', { params });
    return data;
  },
  getFollowUpById: async (id) => {
    const { data } = await axiosInstance.get(`/follow-ups/${id}`);
    return data.data;
  },
  scheduleFollowUp: async (payload, idempotencyKey = createIdempotencyKey()) => {
    const { data } = await axiosInstance.post('/follow-ups', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
  recordActivity: async (id, payload) => {
    const { data } = await axiosInstance.patch(`/follow-ups/${id}/record`, payload);
    return data.data;
  },
  rescheduleFollowUp: async (id, payload) => {
    const { data } = await axiosInstance.patch(`/follow-ups/${id}/reschedule`, payload);
    return data.data;
  },
  getQuotationHistory: async (quotationId) => {
    const { data } = await axiosInstance.get(`/follow-ups/quotation/${quotationId}/history`);
    return data.data;
  },
};
