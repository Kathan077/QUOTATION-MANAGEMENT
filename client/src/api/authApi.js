import axiosInstance from './axiosInstance';

export const authApi = {
  login: async (credentials) => {
    const { data } = await axiosInstance.post('/auth/login', credentials);
    return data.data;
  },
  logout: async (refreshToken) => {
    const { data } = await axiosInstance.post(
      '/auth/logout',
      refreshToken ? { refreshToken } : {}
    );
    return data.data;
  },
  getMe: async () => {
    const { data } = await axiosInstance.get('/auth/me');
    return data.data;
  },
  changePassword: async (payload) => {
    const { data } = await axiosInstance.patch('/auth/change-password', payload);
    return data.data;
  },
};
