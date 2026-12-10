import axiosInstance from './axiosInstance';

export const userApi = {
  getUsers: async (params = {}) => {
    const { data } = await axiosInstance.get('/users', { params });
    return data;
  },
  getAssignableEmployees: async () => {
    const { data } = await axiosInstance.get('/users/assignable');
    return data.data;
  },
  getUserById: async (id) => {
    const { data } = await axiosInstance.get(`/users/${id}`);
    return data.data;
  },
  createUser: async (payload) => {
    const { data } = await axiosInstance.post('/users', payload);
    return data.data;
  },
  updateUser: async (id, payload) => {
    const { data } = await axiosInstance.put(`/users/${id}`, payload);
    return data.data;
  },
  updateUserPermissions: async (id, permissions) => {
    const { data } = await axiosInstance.patch(`/users/${id}/permissions`, { permissions });
    return data.data;
  },
  toggleUserStatus: async (id, isActive) => {
    const { data } = await axiosInstance.patch(`/users/${id}/status`, { isActive });
    return data.data;
  },
};
