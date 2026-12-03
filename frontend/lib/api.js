import axios from 'axios';

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
export const apiUrl = (path) => `${API_BASE}/api${path.startsWith('/') ? path : '/' + path}`;

const api = axios.create({
  baseURL: API_BASE + '/api',
});

if (typeof window !== 'undefined') {
  api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });
}

export default api;