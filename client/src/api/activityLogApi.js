import axiosInstance from './axiosInstance';

export const activityLogApi = {
  getActivityLogs: async (params = {}) => {
    const { data } = await axiosInstance.get('/activity-logs', { params });
    return data;
  },
};
