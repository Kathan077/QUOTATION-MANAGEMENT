import axiosInstance from './axiosInstance';

export const reportApi = {
  getQuotationReport: async (params = {}) => {
    const { data } = await axiosInstance.get('/reports/quotations', { params });
    return data.data;
  },
  getFollowUpReport: async (params = {}) => {
    const { data } = await axiosInstance.get('/reports/follow-ups', { params });
    return data.data;
  },
  getLeadReport: async (params = {}) => {
    const { data } = await axiosInstance.get('/reports/leads', { params });
    return data.data;
  },
  getEmployeeReport: async (params = {}) => {
    const { data } = await axiosInstance.get('/reports/employees', { params });
    return data.data;
  },
};
