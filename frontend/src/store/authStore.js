// ============================================================
// src/store/authStore.js
//
// FIXES:
//  1. Added clearAuth() — wipes local state WITHOUT calling the
//     backend logout API. Used by the interceptor on refresh
//     failure so no additional API call is made from the error
//     handler (which would restart the loop).
//
//  2. logout() now guards against calling the API when there is
//     no accessToken. If the user is already logged out (no token
//     in state), we skip the backend call entirely — this prevents
//     the 401 → refresh → 401 cascade that happened when logout
//     was called on an already-cleared session.
//
//  3. accessToken is NOT persisted to localStorage anymore.
//     Storing the access token in localStorage means that after a
//     page reload the Zustand store rehydrates with a stale,
//     expired token. Every protected API call then gets 401,
//     the interceptor tries to refresh — but if the refresh cookie
//     is also expired the refresh fails, and logout() fires again.
//     By NOT persisting accessToken, on reload the token is null,
//     ProtectedRoute redirects to /login immediately, and the
//     user re-authenticates cleanly. The refresh cookie (httpOnly)
//     is handled by the browser and remains valid independently.
// ============================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';
import api from '../api/axiosInstance';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user:        null,
      accessToken: null,
      isInitializing: true,

      /** Set both user and token after login / register. */
      setAuth: (user, accessToken) => set({ user, accessToken, isInitializing: false }),

      /** Update token only (after silent refresh). */
      setAccessToken: (token) => set({ accessToken: token }),

      /** Merge partial profile updates into the stored user object. */
      updateUser: (updates) =>
        set((state) => ({ user: { ...state.user, ...updates } })),

      /**
       * clearAuth — wipes local state only, NO backend call.
       * Used by the axios interceptor after a failed refresh so we
       * don't fire another API request from inside the error handler.
       */
      clearAuth: () => set({ user: null, accessToken: null, isInitializing: false }),

      /**
       * checkAuth - verifies session on app load.
       * Bypasses the interceptor by calling refresh-token directly.
       */
      checkAuth: async () => {
        const { user } = get();
        if (!user) {
          set({ isInitializing: false });
          return;
        }

        try {
          const { data } = await axios.post(
            (import.meta.env.VITE_API_URL || '/api/v1') + '/auth/refresh-token',
            {},
            { withCredentials: true }
          );
          set({ accessToken: data.data.accessToken });
          
          const res = await api.get('/auth/me');
          set({ user: res.data.data.user, isInitializing: false });
        } catch (error) {
          set({ user: null, accessToken: null, isInitializing: false });
        }
      },

      /**
       * logout — calls the backend to invalidate the refresh cookie,
       * then clears local state.
       *
       * Guard: if there is no accessToken the session is already gone.
       * Skip the API call to prevent a 401 → interceptor → clearAuth
       * → logout → 401 → … infinite chain.
       */
      logout: async () => {
        const { accessToken } = get();
        if (accessToken) {
          try {
            // api.post goes through the interceptor, but the
            // interceptor explicitly skips /auth/logout on 401.
            await api.post('/auth/logout');
          } catch {
            // Network error or 401 — backend cookie is likely already
            // gone. Still clear local state so the UI reflects logout.
          }
        }
        set({ user: null, accessToken: null });
      },
    }),
    {
      name: 'auth-storage',
      // ⚠️  Persist ONLY the user profile — NOT the accessToken.
      //
      // Reason: access tokens are short-lived (15 min). If we persist
      // them to localStorage, every page reload rehydrates an expired
      // token. The next API call gets 401, the interceptor tries to
      // refresh — if the refresh cookie is also expired the chain fails
      // and the user is stuck in a logout loop.
      //
      // The correct behaviour is:
      //   - On reload with a valid refresh cookie → ProtectedRoute
      //     renders, first API call gets 401, interceptor silently
      //     refreshes once, user stays logged in.
      //   - On reload with an expired refresh cookie → interceptor
      //     refresh fails, clearAuth() runs, redirect to /login.
      partialize: (s) => ({ user: s.user }),
    }
  )
);
