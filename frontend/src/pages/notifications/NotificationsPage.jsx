import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Heart, MessageSquare, UserPlus, Repeat2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { getNotifications, markAllRead } from '../../api/notifications.api';
import { formatDistanceToNow } from 'date-fns';

const TYPE_CONFIG = {
  LIKE:    { icon: Heart,       color: 'text-red-500',    bg: 'bg-red-50 dark:bg-red-950/30',    text: 'liked your post' },
  COMMENT: { icon: MessageSquare, color: 'text-brand-500', bg: 'bg-brand-50 dark:bg-brand-950/30', text: 'commented on your post' },
  FOLLOW:  { icon: UserPlus,    color: 'text-green-500',  bg: 'bg-green-50 dark:bg-green-950/30', text: 'started following you' },
  MENTION: { icon: Bell,        color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-950/20', text: 'mentioned you' },
  REPOST:  { icon: Repeat2,     color: 'text-sky-500',   bg: 'bg-sky-50 dark:bg-sky-950/30',    text: 'reposted your post' },
};

function NotificationItem({ notification, index }) {
  const navigate = useNavigate();
  const timeAgo = notification.createdAt
    ? formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })
    : 'just now';

  const config = TYPE_CONFIG[notification.type] || {
    icon: Bell, color: 'text-gray-500', bg: 'bg-gray-50', text: 'interacted with you'
  };
  const TypeIcon = config.icon;

  const handleClick = () => {
    if (notification.type === 'FOLLOW') {
      navigate(`/profile/${notification.actor?.username}`);
    } else if (notification.entityId) {
      // Navigate to feed — the post lives there
      navigate('/');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.2 }}
      onClick={handleClick}
      className={`flex items-start gap-3 p-4 rounded-xl cursor-pointer transition-colors ${
        notification.isRead
          ? 'bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/60'
          : 'bg-brand-50 dark:bg-brand-950/20 border-l-2 border-brand-500 hover:bg-brand-100/60 dark:hover:bg-brand-950/30'
      }`}
    >
      {/* Avatar + type icon */}
      <div className="relative flex-shrink-0">
        <Link
          to={`/profile/${notification.actor?.username}`}
          onClick={(e) => e.stopPropagation()}
          className="block w-10 h-10 rounded-full bg-brand-500 overflow-hidden ring-2 ring-white dark:ring-gray-900"
        >
          {notification.actor?.avatarUrl ? (
            <img src={notification.actor.avatarUrl} alt="avatar" className="w-full h-full object-cover" />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-white font-bold text-sm">
              {notification.actor?.username?.[0]?.toUpperCase() || '?'}
            </span>
          )}
        </Link>
        {/* Type badge */}
        <span className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center ${config.bg}`}>
          <TypeIcon size={11} className={config.color} />
        </span>
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-800 dark:text-gray-200 leading-snug">
          <Link
            to={`/profile/${notification.actor?.username}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold hover:underline"
          >
            @{notification.actor?.username}
          </Link>{' '}
          <span>{config.text}</span>
        </p>
        <p className="text-xs text-gray-400 mt-0.5">
          {timeAgo.replace('about ', '')}
        </p>
      </div>

      {/* Unread dot */}
      {!notification.isRead && (
        <div className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0 mt-1.5" />
      )}
    </motion.div>
  );
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError
  } = useInfiniteQuery({
    queryKey: ['notifications'],
    queryFn: ({ pageParam }) => getNotifications({ cursor: pageParam }),
    getNextPageParam: (last) => last.data?.data?.hasMore ? last.data?.data?.nextCursor : undefined,
  });

  const markAllMutation = useMutation({
    mutationFn: markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      toast.success('All notifications marked as read');
    },
    onError: () => toast.error('Failed to mark as read'),
  });

  const notifications = data?.pages.flatMap(p => p.data?.data?.notifications ?? []) ?? [];
  const hasUnread = notifications.some((n) => !n.isRead);

  // Automatically mark all as read when opening the page
  useEffect(() => {
    if (hasUnread) {
      markAllMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnread]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Bell size={22} className="text-gray-700 dark:text-gray-300" />
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Notifications</h1>
        </div>
        {hasUnread && (
          <button
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
            className="flex items-center gap-1.5 text-xs text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-50"
          >
            <CheckCheck size={14} />
            Mark all read
          </button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-gray-400">
          <Bell size={48} className="mx-auto mb-3 opacity-30" />
          <p>Could not load notifications.</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Bell size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No notifications yet</p>
          <p className="text-sm mt-1">When someone likes or follows you, it'll show up here.</p>
        </div>
      ) : (
        <AnimatePresence>
          <div className="space-y-2">
            {notifications.map((n, i) => (
              <NotificationItem key={n.id} notification={n} index={i} />
            ))}

          {hasNextPage && (
              <button
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="w-full text-center text-sm text-brand-500 py-4 hover:underline"
              >
                {isFetchingNextPage ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
}
