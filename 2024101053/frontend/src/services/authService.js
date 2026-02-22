import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || '';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (err) => Promise.reject(err)
);

export const clearAuthTokens = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('role');
  localStorage.removeItem('userId');
  localStorage.removeItem('email');
};

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      clearAuthTokens();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authService = {
  clearAuthTokens,
  login: (email, password) => api.post('/auth/login', { email: (email || '').trim(), password: password || '' }),
  register: (email, password, participanttype, additionalData = {}) =>
    api.post('/auth/register', {
      email: (email || '').trim(), password: password || '', participanttype,
      firstName: additionalData.firstName || '', lastName: additionalData.lastName || '',
      contactNumber: additionalData.contactNumber || '', collegeOrOrgName: additionalData.collegeOrOrgName || '',
      interests: additionalData.interests || []
    }),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  getDashboard: () => api.get('/auth/dashboard'),
  changePassword: (data) => api.post('/auth/change-password', data),
  logout: () => api.post('/auth/logout').finally(clearAuthTokens),
  savePreferences: (data) => api.put('/auth/preferences', data),
  getOrganizers: () => api.get('/auth/organizers'),
  getOrganizerDetails: (id) => api.get(`/auth/organizers/${id}`),
  followOrganizer: (id) => api.post(`/auth/organizers/${id}/follow`),
  unfollowOrganizer: (id) => api.post(`/auth/organizers/${id}/unfollow`),
  getOrganizerProfile: () => api.get('/auth/organizer-profile'),
  updateOrganizerProfile: (data) => api.put('/auth/organizer-profile', data),
  requestPasswordReset: (reason) => api.post('/auth/password-reset-request', { reason }),
  getMyPasswordResetRequests: () => api.get('/auth/password-reset-request/mine'),
};

export default api;
