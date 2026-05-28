// ============================================================
// src/components/layout/MobileNav.jsx
//
// FIX: /notifications was in the items list but the route didn't
// exist → NavLink silently fell through to the `*` catch-all →
// redirect to `/` → ProtectedRoute re-renders → React Query
// refetches → 401 storm → refresh loop.
//
// Now /notifications is a real registered route (App.jsx) so the
// link works correctly.
// ============================================================

import { NavLink } from 'react-router-dom';
import { Home, Search, Bell, MessageCircle, User } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { getUnreadCount } from '../../api/notifications.api';
import { useChatUnreadStore } from '../../store/socketStore';
import { cn } from '../../utils/cn';

const items = [
  { to: '/',              icon: Home,          label: 'Home'  },
  { to: '/explore',       icon: Search,        label: 'Explore' },
  { to: '/notifications', icon: Bell,          label: 'Alerts' },
  { to: '/chat',          icon: MessageCircle, label: 'Chat'  },
];

export default function MobileNav() {
  const { user } = useAuthStore();
  const { data: unreadData } = useQuery({
    queryKey: ['unread-count'],
    queryFn: getUnreadCount,
  });
  const unreadCount = unreadData?.data?.data?.count || 0;
  const chatUnread = useChatUnreadStore((s) => s.totalUnread);

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 z-50">
      <div className="flex items-center justify-around py-2">
        {items.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 p-2 rounded-xl transition-colors text-xs',
                isActive ? 'text-brand-500' : 'text-gray-500 dark:text-gray-400'
              )
            }
          >
            <span className="relative">
              <Icon size={22} />
              {/* Notifications unread badge */}
              {label === 'Alerts' && unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
              {/* Chat unread badge */}
              {label === 'Chat' && chatUnread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-brand-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {chatUnread > 99 ? '99+' : chatUnread}
                </span>
              )}
            </span>
            <span>{label}</span>
          </NavLink>
        ))}

        <NavLink
          to={`/profile/${user?.username}`}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 p-2 rounded-xl text-xs',
              isActive ? 'text-brand-500' : 'text-gray-500'
            )
          }
        >
          <User size={22} />
          <span>Profile</span>
        </NavLink>
      </div>
    </nav>
  );
}
