import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import ProtectedRoute from './components/layout/ProtectedRoute';

const LoginPage           = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage        = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage  = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage   = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyEmailPage     = lazy(() => import('./pages/auth/VerifyEmailPage'));
const FeedPage            = lazy(() => import('./pages/feed/FeedPage'));
const ProfilePage         = lazy(() => import('./pages/profile/ProfilePage'));
const ExplorePage         = lazy(() => import('./pages/explore/ExplorePage'));
const ChatPage            = lazy(() => import('./pages/chat/ChatPage'));
const SettingsPage        = lazy(() => import('./pages/settings/SettingsPage'));
const NotificationsPage   = lazy(() => import('./pages/notifications/NotificationsPage'));
const SavedPostsPage      = lazy(() => import('./pages/saved/SavedPostsPage'));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
      <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export default function App() {
  const { user, isInitializing, checkAuth } = useAuthStore();
  const initTheme = useThemeStore(s => s.initTheme);

  useEffect(() => {
    initTheme(); // sync <html class> with persisted theme before first paint
    checkAuth();
  }, [checkAuth, initTheme]);

  if (isInitializing) {
    return <PageLoader />;
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public routes */}
        <Route path="/login"    element={!user ? <LoginPage />    : <Navigate to="/" replace />} />
        <Route path="/register" element={!user ? <RegisterPage /> : <Navigate to="/" replace />} />
        <Route path="/forgot-password"       element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/verify-email/:token"   element={<VerifyEmailPage />} />

        {/* Protected routes — all rendered inside ProtectedRoute layout */}
        <Route element={<ProtectedRoute />}>
          <Route path="/"                 element={<FeedPage />} />
          <Route path="/profile/:id"      element={<ProfilePage />} />
          <Route path="/explore"          element={<ExplorePage />} />
          <Route path="/notifications"    element={<NotificationsPage />} />
          <Route path="/saved"            element={<SavedPostsPage />} />
          <Route path="/chat"             element={<ChatPage />} />
          <Route path="/settings"         element={<SettingsPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
