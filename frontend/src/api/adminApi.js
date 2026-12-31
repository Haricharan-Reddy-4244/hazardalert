import axiosClient from './axiosClient';

export const adminApi = {
  dashboard: () => axiosClient.get('/admin/dashboard').then((r) => r.data),
  dispatchPlan: (crewUnits = 5) =>
    axiosClient.get('/admin/dispatch-plan', { params: { crewUnits } }).then((r) => r.data),
  users: (params = {}) => axiosClient.get('/admin/users', { params }).then((r) => r.data),
  updateStatus: (id, body) => axiosClient.patch(`/admin/hazards/${id}/status`, body).then((r) => r.data)
};
