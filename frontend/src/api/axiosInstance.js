// ============================================================
// src/api/axiosInstance.js
//
// FIXES:
//  1. isRefreshing mutex — only ONE refresh call ever runs at a time.
//     Subsequent 401s while a refresh is in flight are queued and
//     resolved/rejected together once the refresh settles.
//
//  2. Refresh request uses plain axios (no interceptors) to avoid
//     the interceptor intercepting its own 401 recursively.
//
//  3. If the user has NO accessToken at the time of a 401, we do
//     NOT attempt a refresh — we clear state and redirect immediately.
//     This prevents the loop when Zustand rehydrates stale tokens.
//
//  4. Logout endpoint is explicitly excluded from retry logic.
//     A failed logout should never trigger another refresh attempt.
//
//  5. After a failed refresh we call clearAuth() (not the full
//     logout() action) to avoid firing another API request in the
//     error handler, which would restart the loop.
// ============================================================

import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const axiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

// ─── Request interceptor ────────────────────────────────────
// Attach the current access token to every outgoing request.
axiosInstance.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = 'Bearer ' + token;
  }
  return config;
});

// ─── Refresh mutex state ─────────────────────────────────────
// These live in module scope (not React state) so they survive
// across component re-renders and are shared by all requests.
let isRefreshing = false;
let failedQueue  = []; // { resolve, reject }[]

/**
 * Drain the queue after a refresh attempt settles.
 * @param {string|null} token - new token on success, null on failure
 * @param {Error|null}  error - error on failure, null on success
 */
const drainQueue = (token, error) => {
  failedQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(token)
  );
  failedQueue = [];
};

// ─── Response interceptor ────────────────────────────────────
axiosInstance.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    // ── Only handle 401s ────────────────────────────────────
    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    // ── Never retry the refresh endpoint itself ─────────────
    // If /auth/refresh-token returns 401 we must NOT recurse.
    if (original.url?.includes('/auth/refresh-token')) {
      return Promise.reject(error);
    }

    // ── Never retry the logout endpoint ─────────────────────
    // A 401 on logout means the session is already gone — just
    // clear local state and move on.
    if (original.url?.includes('/auth/logout')) {
      useAuthStore.getState().clearAuth();
      return Promise.reject(error);
    }

    // ── Guard: if there is no token at all, don't refresh ───
    // This handles the case where Zustand rehydrates a stale
    // user object but the token was already wiped.
    if (!useAuthStore.getState().accessToken) {
      useAuthStore.getState().clearAuth();
      return Promise.reject(error);
    }

    // ── Already retried this exact request — give up ────────
    if (original._retry) {
      useAuthStore.getState().clearAuth();
      return Promise.reject(error);
    }

    // ── A refresh is already in flight — queue this request ─
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((newToken) => {
          original.headers.Authorization = 'Bearer ' + newToken;
          return axiosInstance(original);
        })
        .catch((err) => Promise.reject(err));
    }

    // ── Start a fresh refresh ────────────────────────────────
    original._retry = true;
    isRefreshing    = true;

    try {
      // Use raw axios — NOT axiosInstance — so this request does
      // NOT pass through the response interceptor above and cannot
      // trigger a recursive 401 → refresh → 401 loop.
      const { data } = await axios.post(
        BASE_URL + '/auth/refresh-token',
        {},
        { withCredentials: true }
      );

      const newToken = data.data.accessToken;
      useAuthStore.getState().setAccessToken(newToken);

      // Replay all queued requests with the new token
      drainQueue(newToken, null);

      original.headers.Authorization = 'Bearer ' + newToken;
      return axiosInstance(original);
    } catch (refreshError) {
      // Refresh failed — reject all queued requests and clear auth
      drainQueue(null, refreshError);
      useAuthStore.getState().clearAuth();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default axiosInstance;
