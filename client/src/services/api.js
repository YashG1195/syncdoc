import axios from 'axios';

const TOKEN_KEY = 'syncdoc.token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getSocketUrl() {
  const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  return String(base).replace(/\/api\/?$/, '');
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data?.data ?? response.data,
  (error) => {
    const message = error.response?.data?.error || error.message || 'Request failed';
    return Promise.reject(new Error(message));
  },
);

export async function exportDocument(id, format) {
  const response = await api.get(`/documents/${id}/export`, {
    params: { format },
    responseType: 'blob',
  });
  return response;
}

export default api;
