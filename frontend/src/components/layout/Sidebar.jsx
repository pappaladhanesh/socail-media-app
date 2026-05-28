// ============================================================
// src/components/layout/Sidebar.jsx
//
// FIXES:
//  1. Logout double-call removed.
//     Previously: useMutation called `logout` API directly, then
//     onSuccess called `useAuthStore.getState().logout()` which
//     called the API AGAIN. Now: the button calls
//     useAuthStore.getState().logout() directly (which handles
//     the API call internally) with a loading guard.
//
//  2. Logout button disabled while pending to prevent double-clicks.
//
//  3. /notifications route added to navItems (was linking to a
//     route that didn't exist in App.jsx, causing silent failures).
// ============================================================

import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Home, Search, Bell, MessageCircle,
  User, Settings, LogOut, Moon, Sun, Bookmark,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useQuery } from '@tanstack/react-query';
import { getUnreadCount } from '../../api/notifications.api';
import { useChatUnreadStore } from '../../store/socketStore';
import Avatar from '../ui/Avatar';
import { cn } from '../../utils/cn';

const navItems = [
  { to: '/',              icon: Home,          label: 'Home'          },
  { to: '/explore',       icon: Search,        label: 'Explore'       },
  { to: '/notifications', icon: Bell,          label: 'Notifications' },
  { to: '/saved',         icon: Bookmark,      label: 'Saved'         },
  { to: '/chat',          icon: MessageCircle, label: 'Messages'      },
  { to: '/settings',      icon: Settings,      label: 'Settings'      },
];

export default function Sidebar() {
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [loggingOut, setLoggingOut] = useState(false);

  const { data: unreadData } = useQuery({
    queryKey: ['unread-count'],
    queryFn: getUnreadCount,
  });
  const unreadCount = unreadData?.data?.data?.count || 0;
  const chatUnread = useChatUnreadStore((s) => s.totalUnread);

  const handleLogout = async () => {
    if (loggingOut) return;           // prevent double-click
    setLoggingOut(true);
    try {
      await useAuthStore.getState().logout();
    } finally {
      // logout() clears state and the redirect is handled by
      // ProtectedRoute detecting user === null. We don't need
      // window.location.href here — React Router handles it.
      setLoggingOut(false);
    }
  };

  return (
    <nav className="flex flex-col h-full">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-3 mb-8 px-3">
        <div className="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center text-white font-bold text-lg">
          N
        </div>
        <span className="font-bold text-xl text-gray-900 dark:text-white">Nexus</span>
      </Link>

      {/* Navigation links */}
      <div className="flex-1 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                isActive
                  ? 'bg-brand-50 dark:bg-brand-950/30 text-brand-600 dark:text-brand-400'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              )
            }
          >
            <span className="relative">
              <Icon size={20} />
              {/* Badge: notifications unread */}
              {label === 'Notifications' && unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
              {/* Badge: chat unread */}
              {label === 'Messages' && chatUnread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-brand-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {chatUnread > 99 ? '99+' : chatUnread}
                </span>
              )}
            </span>
            {label}
          </NavLink>
        ))}

        {/* Profile link */}
        <NavLink
          to={`/profile/${user?.username}`}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
              isActive
                ? 'bg-brand-50 dark:bg-brand-950/30 text-brand-600'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            )
          }
        >
          <User size={20} />Profile
        </NavLink>
      </div>

      {/* Bottom controls */}
      <div className="space-y-2">
        <button
          onClick={toggleTheme}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>

        <div className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800">
          <Link
            to={`/profile/${user?.username}`}
            className="flex items-center gap-2 flex-1 min-w-0"
          >
            <Avatar src={user?.avatarUrl || user?.avatar_url} alt={user?.fullName || user?.full_name} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                {user?.fullName || user?.full_name}
              </p>
              <p className="text-xs text-gray-400 truncate">@{user?.username}</p>
            </div>
          </Link>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign out"
            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LogOut size={16} className={loggingOut ? 'animate-pulse' : ''} />
          </button>
        </div>
      </div>
    </nav>
  );
}
