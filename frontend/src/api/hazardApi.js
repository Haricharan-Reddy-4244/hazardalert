import axiosClient from './axiosClient';

function toFormData(payload) {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    formData.append(key, value);
  });
  return formData;
}

export const hazardApi = {
  list: (params = {}) => axiosClient.get('/hazards', { params }).then((r) => r.data),
  map: (params = {}) => axiosClient.get('/hazards/map', { params }).then((r) => r.data),
  nearby: (params) => axiosClient.get('/hazards/nearby', { params }).then((r) => r.data),
  corridorSafety: (params) => axiosClient.get('/hazards/corridor-safety', { params }).then((r) => r.data),
  publicStats: () => axiosClient.get('/hazards/stats/public').then((r) => r.data),
  meta: () => axiosClient.get('/meta').then((r) => r.data),
  getById: (id) => axiosClient.get(`/hazards/${id}`).then((r) => r.data),

  create: (payload) => {
    const hasFile = payload.image instanceof File;
    const body = hasFile ? toFormData(payload) : payload;
    return axiosClient.post('/hazards', body).then((r) => r.data);
  },

  update: (id, payload) => {
    const hasFile = payload.image instanceof File;
    const body = hasFile ? toFormData(payload) : payload;
    return axiosClient.patch(`/hazards/${id}`, body).then((r) => r.data);
  },

  remove: (id) => axiosClient.delete(`/hazards/${id}`).then((r) => r.data),

  getVotes: (id) => axiosClient.get(`/hazards/${id}/votes`).then((r) => r.data),
  submitVote: (id, body) => axiosClient.post(`/hazards/${id}/vote`, body).then((r) => r.data),
  updateVote: (id, body) => axiosClient.put(`/hazards/${id}/vote`, body).then((r) => r.data),
  deleteVote: (id) => axiosClient.delete(`/hazards/${id}/vote`).then((r) => r.data),

  getRepairChecks: (id) => axiosClient.get(`/hazards/${id}/repair-checks`).then((r) => r.data),
  submitRepairCheck: (id, body) =>
    axiosClient.post(`/hazards/${id}/repair-check`, body).then((r) => r.data)
};
