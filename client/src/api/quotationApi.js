import axiosInstance from './axiosInstance';

const createIdempotencyKey = (prefix = 'qtn') =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const quotationApi = {
  getQuotations: async (params = {}) => {
    const { data } = await axiosInstance.get('/quotations', { params });
    return data;
  },
  getQuotationById: async (id) => {
    const { data } = await axiosInstance.get(`/quotations/${id}`);
    return data.data;
  },
  createQuotation: async (payload, idempotencyKey = createIdempotencyKey('qtn')) => {
    const { data } = await axiosInstance.post('/quotations', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
  updateQuotation: async (id, payload) => {
    const { data } = await axiosInstance.put(`/quotations/${id}`, payload);
    return data.data;
  },
  reviseQuotation: async (id, payload, idempotencyKey = createIdempotencyKey('rev')) => {
    const { data } = await axiosInstance.post(`/quotations/${id}/revise`, payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return data.data;
  },
  updateStatus: async (id, status, remarks = '') => {
    const { data } = await axiosInstance.patch(`/quotations/${id}/status`, {
      status,
      remarks,
    });
    return data.data;
  },
  getRevisions: async (id) => {
    const { data } = await axiosInstance.get(`/quotations/${id}/revisions`);
    return data.data;
  },
  fetchPdfBlob: async (id, inline = false) => {
    const response = await axiosInstance.get(`/quotations/${id}/pdf`, {
      params: inline ? { inline: 'true' } : undefined,
      responseType: 'blob',
    });
    return response.data;
  },
};
