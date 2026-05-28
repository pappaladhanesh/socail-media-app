import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useSocketStore } from '../../store/socketStore';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import { useSocketEvents } from '../../hooks/useSocketEvents';

export default function ProtectedRoute() {
  const { user, accessToken } = useAuthStore();
  const { connect, disconnect } = useSocketStore();

  // Require BOTH user object AND a valid token — user alone is stale state
  if (!user || !accessToken) return <Navigate to="/login" replace />;

  // Connect socket as soon as the user is authenticated; clean up on logout
  useEffect(() => {
    console.log('[Socket] Connecting with token...');
    connect(accessToken);
    return () => {
      console.log('[Socket] Disconnecting on unmount.');
      disconnect();
    };
  }, [accessToken, connect, disconnect]);

  useSocketEvents();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="max-w-6xl mx-auto flex">
        <aside className="hidden lg:block w-64 xl:w-72 flex-shrink-0">
          <div className="sticky top-0 h-screen py-6 pr-4">
            <Sidebar />
          </div>
        </aside>
        <main className="flex-1 min-w-0 pb-20 lg:pb-0">
          <Outlet />
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
