// ============================================================
// src/api/auth.api.js
//
// FIX: logout() now uses raw axios instead of the axiosInstance.
//
// Using axiosInstance for logout means its response interceptor
// runs. If the backend returns 401 (session already gone), the
// interceptor would attempt a token refresh — which fails — then
// call clearAuth() — which triggers a re-render — which re-runs
// effects — which calls logout again. Infinite loop.
//
// By using plain axios for logout, we bypass the interceptor
// entirely. A 401 response is simply ignored (the authStore's
// logout() method already catches and ignores errors).
// ============================================================

import axios from 'axios';
import api from './axiosInstance';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Auth endpoints that go through the interceptor (have valid tokens)
export const login          = (data)        => api.post('/auth/login', data);
export const register       = (data)        => api.post('/auth/register', data);
export const getMe          = ()            => api.get('/auth/me');
export const forgotPassword = (data)        => api.post('/auth/forgot-password', data);
export const resetPassword  = (token, data) => api.post('/auth/reset-password/' + token, data);
export const verifyEmail    = (token)       => api.get('/auth/verify-email/' + token);
export const resendVerification = (data)    => api.post('/auth/resend-verification', data);

// Logout uses raw axios — bypasses the response interceptor.
// A 401 response here just means the session is already gone;
// the authStore.logout() caller ignores the error gracefully.
export const logout = () =>
  axios.post(
    BASE_URL + '/auth/logout',
    {},
    { withCredentials: true }
  );
