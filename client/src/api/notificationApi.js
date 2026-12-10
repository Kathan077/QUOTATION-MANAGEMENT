import axiosInstance from './axiosInstance';

export const notificationApi = {
  getNotifications: async (params = {}) => {
    const { data } = await axiosInstance.get('/notifications', { params });
    return data;
  },
  getRemindersSummary: async () => {
    const { data } = await axiosInstance.get('/notifications/reminders-summary');
    return data.data;
  },
  markAsRead: async (id) => {
    const { data } = await axiosInstance.patch(`/notifications/${id}/read`);
    return data.data;
  },
  markAllAsRead: async () => {
    const { data } = await axiosInstance.patch('/notifications/read-all');
    return data.data;
  },
};
