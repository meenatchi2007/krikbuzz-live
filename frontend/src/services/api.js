import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('krikbuzz_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error ||
      error.response?.data?.message ||
      error.message ||
      'Network error. Please try again.';
    return Promise.reject(Object.assign(error, { friendlyMessage: message }));
  }
);

export const authApi = {
  signup: (data) => api.post('/auth/signup', data).then((r) => r.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
};

export const matchApi = {
  list: () => api.get('/matches').then((r) => r.data),
  get: (id) => api.get(`/matches/${id}`).then((r) => r.data),
  getBalls: (id, since = 0) => api.get(`/matches/${id}/balls?since=${since}`).then((r) => r.data),
  getSummaries: (id) => api.get(`/matches/${id}/summaries`).then((r) => r.data),
  getLeaderboard: (id) => api.get(`/matches/${id}/leaderboard`).then((r) => r.data),
  submitPrediction: (id, payload) =>
    api.post(`/matches/${id}/predictions`, payload).then((r) => r.data),
  getMyPredictions: (id) => api.get(`/matches/${id}/predictions/me`).then((r) => r.data),
  getChat: (id) => api.get(`/matches/${id}/chat`).then((r) => r.data),
  postChat: (id, text) => api.post(`/matches/${id}/chat`, { text }).then((r) => r.data),
  askMatch: (id, question) => api.post(`/matches/${id}/ask`, { question }).then((r) => r.data),
  getVapidKey: () => api.get('/matches/push/vapid-public-key').then((r) => r.data),
  subscribePush: (id, sub) => api.post(`/matches/${id}/push-subscribe`, sub).then((r) => r.data),
  getFollowStatus: (id) => api.get(`/matches/${id}/follow`).then((r) => r.data),
  toggleFollow: (id, follow) => api.post(`/matches/${id}/follow`, { follow }).then((r) => r.data),
  simulate: (id, payload = {}) => api.post(`/matches/${id}/simulate`, payload).then((r) => r.data),
};

export const notificationApi = {
  list: (matchId = null) =>
    api.get(matchId ? `/notifications?matchId=${encodeURIComponent(matchId)}` : '/notifications').then((r) => r.data),
  markRead: (notifId) => api.patch(`/notifications/${notifId}/read`).then((r) => r.data),
  markAllRead: (matchId = null) =>
    api.patch('/notifications/read-all', matchId ? { matchId } : {}).then((r) => r.data),
  clearAll: (matchId = null) =>
    api.delete(matchId ? `/notifications?matchId=${encodeURIComponent(matchId)}` : '/notifications').then((r) => r.data),
};

export const adminApi = {
  overview: () => api.get('/admin/overview').then((r) => r.data),
};

export default api;
