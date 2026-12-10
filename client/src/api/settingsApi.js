import axiosInstance from './axiosInstance';

export const settingsApi = {
  getSettings: async () => {
    const { data } = await axiosInstance.get('/settings');
    return data.data;
  },
  updateSettings: async (payload) => {
    const { data } = await axiosInstance.put('/settings', payload);
    return data.data;
  },
  uploadLogo: async (file) => {
    const formData = new FormData();
    formData.append('logo', file);
    const { data } = await axiosInstance.post('/settings/logo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },
  exportBackup: async () => {
    const response = await axiosInstance.get('/settings/backup/export', {
      responseType: 'blob',
    });
    return response;
  },
  restoreBackup: async (file) => {
    const formData = new FormData();
    formData.append('backup', file);
    const { data } = await axiosInstance.post('/settings/backup/restore', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },
};
