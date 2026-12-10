import axiosInstance from './axiosInstance';

export const dashboardApi = {
  getSummary: async () => {
    const { data } = await axiosInstance.get('/dashboard/summary');
    return data.data;
  },
};
