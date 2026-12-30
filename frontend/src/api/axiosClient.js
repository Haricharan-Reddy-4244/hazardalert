import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_STORAGE_KEY = 'hazardalert_jwt';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000
});

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.code;
    if (
      status === 401 &&
      (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID' || code === 'USER_NOT_FOUND')
    ) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      if (typeof onUnauthorizedCallback === 'function') {
        onUnauthorizedCallback(error?.response?.data?.message || 'Session expired. Please sign in again.');
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
