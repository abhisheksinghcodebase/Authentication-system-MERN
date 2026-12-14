/**
 * authApi.js — Axios instance + all auth API calls.
 *
 * Access tokens are kept strictly in memory (never localStorage).
 * Long-lived sessions use an HTTP-only refresh token cookie rotated via /auth/refresh.
 */
import axios from 'axios';

let accessToken = null;
let unauthorizedHandler = null;
let refreshPromise = null;

export const setAccessToken = (token) => {
  accessToken = token || null;
};

export const getAccessToken = () => accessToken;

export const clearAccessToken = () => {
  accessToken = null;
};

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
};

// ── Axios instance ────────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 10000,
});

// ── Request interceptor: attach in-memory access token automatically ──────────
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

const SKIP_REFRESH_PATHS = [
  '/auth/refresh',
  '/auth/login',
  '/auth/register',
  '/auth/google',
  '/auth/logout',
];

const shouldAttemptRefresh = (error) => {
  const status = error.response?.status;
  const originalRequest = error.config;
  if (status !== 401 || !originalRequest || originalRequest._retry) {
    return false;
  }
  const url = originalRequest.url || '';
  return !SKIP_REFRESH_PATHS.some((path) => url.includes(path));
};

// ── Response interceptor: unwrap data, auto-refresh on 401 ────────────────────
api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    if (shouldAttemptRefresh(error)) {
      const originalRequest = error.config;
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = api.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        }
        const data = await refreshPromise;
        if (data?.token) {
          setAccessToken(data.token);
          originalRequest.headers.Authorization = `Bearer ${data.token}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        clearAccessToken();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        const msg =
          refreshError?.message || 'Session expired. Please log in again.';
        return Promise.reject(new Error(msg));
      }
    }

    const message =
      error.response?.data?.message || error.message || 'Something went wrong';
    return Promise.reject(new Error(message));
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Public & Protected API functions
// ─────────────────────────────────────────────────────────────────────────────

/** POST /api/auth/register */
export const registerUser = (name, email, password) =>
  api.post('/auth/register', { name, email, password });

/** POST /api/auth/login */
export const loginUser = (email, password) =>
  api.post('/auth/login', { email, password });

/** POST /api/auth/refresh */
export const refreshSession = () => api.post('/auth/refresh', undefined, { timeout: 4000 });

/** POST /api/auth/logout */
export const logoutUser = () => api.post('/auth/logout');

/** POST /api/auth/google */
export const googleLoginApi = (credential) =>
  api.post('/auth/google', { credential });

/** GET /api/auth/google-client-id */
export const fetchGoogleClientId = () =>
  api.get('/auth/google-client-id');

/** GET /api/auth/me */
export const getProfile = () => api.get('/auth/me');

/** PUT /api/auth/update-profile */
export const updateProfile = (data) => api.put('/auth/update-profile', data);

/** PUT /api/auth/change-password */
export const changePassword = (currentPassword, newPassword) =>
  api.put('/auth/change-password', { currentPassword, newPassword });

/** POST /api/auth/forgot-password */
export const forgotPassword = (email) =>
  api.post('/auth/forgot-password', { email });

/** POST /api/auth/reset-password/:token */
export const resetPassword = (token, password) =>
  api.post(`/auth/reset-password/${token}`, { password });

/** DELETE /api/auth/delete-account */
export const deleteAccount = () => api.delete('/auth/delete-account');

export default api;
