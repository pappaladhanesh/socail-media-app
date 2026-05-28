import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, BadgeCheck, UserPlus, UserCheck, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

import { getFollowers, getFollowing, toggleFollow } from '../../api/users.api';
import { useAuthStore } from '../../store/authStore';

// ─── Single user row ─────────────────────────────────────────
function UserRow({ user, currentUserId, onClose, onFollowToggle, isFollowPending }) {
  const isCurrentUser = user.id === currentUserId;
  return (
    <div className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
      <Link to={`/profile/${user.username}`} className="flex-shrink-0" onClick={onClose}>
        <div className="w-11 h-11 rounded-full bg-brand-500 overflow-hidden flex items-center justify-center text-white font-bold">
          {user.avatarUrl
            ? <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
            : (user.fullName?.[0] ?? 'U')}
        </div>
      </Link>

      <Link to={`/profile/${user.username}`} className="flex-1 min-w-0" onClick={onClose}>
        <div className="flex items-center gap-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user.fullName}</p>
          {user.isVerified && <BadgeCheck size={13} className="text-brand-500 flex-shrink-0" />}
        </div>
        <p className="text-xs text-gray-400 truncate">@{user.username}</p>
      </Link>

      {!isCurrentUser && (
        <button
          onClick={() => onFollowToggle(user.id, user.isFollowing)}
          disabled={isFollowPending}
          className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
            user.isFollowing
              ? 'border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:border-red-300 hover:text-red-500'
              : 'bg-brand-500 hover:bg-brand-600 text-white'
          }`}
        >
          {user.isFollowing
            ? <><UserCheck size={12} /> Following</>
            : <><UserPlus  size={12} /> Follow</>}
        </button>
      )}
    </div>
  );
}

// ─── Skeleton row ────────────────────────────────────────────
function UserRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-5 py-3 animate-pulse">
      <div className="w-11 h-11 rounded-full bg-gray-200 dark:bg-gray-700 flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-32" />
        <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded w-20" />
      </div>
      <div className="h-7 w-20 bg-gray-200 dark:bg-gray-700 rounded-full" />
    </div>
  );
}

// ─── Main Modal ───────────────────────────────────────────────
export default function FollowListModal({ isOpen, onClose, userId, type }) {
  const queryClient    = useQueryClient();
  const currentUser    = useAuthStore(s => s.user);
  const queryKey       = ['follow-list', userId, type];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => type === 'followers' ? getFollowers(userId) : getFollowing(userId),
    select: (res) => res.data?.data?.users ?? [],
    enabled: isOpen && !!userId,
    staleTime: 1000 * 30,
  });

  const users = data ?? [];

  const followMutation = useMutation({
    mutationFn: ({ id }) => toggleFollow(id),
    onMutate: async ({ id, isFollowing }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);

      // Optimistically toggle inside the list
      queryClient.setQueryData(queryKey, (old) => {
        if (!old) return old;
        // old is the axios response (raw cache)
        const prevUsers = old.data?.data?.users ?? [];
        return {
          ...old,
          data: {
            ...old.data,
            data: {
              ...old.data?.data,
              users: prevUsers.map(u =>
                u.id === id ? { ...u, isFollowing: !isFollowing } : u
              ),
            },
          },
        };
      });

      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
      toast.error('Failed to update follow status');
    },
    onSettled: () => {
      // Refresh the list and the profile page counts
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['suggested-users'] });
    },
  });

  const title = type === 'followers' ? 'Followers' : 'Following';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="fl-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
          />

          {/* ── Mobile: bottom sheet ── Desktop: centered dialog ──── */}
          <motion.div
            key="fl-modal"
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 300 }}
            className={[
              // Shared
              'fixed z-50 flex flex-col',
              'bg-white dark:bg-gray-900 shadow-2xl overflow-hidden',
              // Mobile: full-width bottom sheet
              'inset-x-0 bottom-0 rounded-t-3xl',
              'max-h-[92dvh]',
              // Desktop override: centred dialog
              'md:inset-auto md:top-1/2 md:left-1/2',
              'md:-translate-x-1/2 md:-translate-y-1/2',
              'md:w-[420px] md:max-h-[80vh]',
              'md:rounded-2xl',
            ].join(' ')}
            style={{ willChange: 'transform' }}
          >
            {/* Drag handle pill — mobile only */}
            <div className="md:hidden flex justify-center pt-3 pb-1 flex-shrink-0">
              <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">{title}</h2>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* User list */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              {isLoading ? (
                <div className="divide-y divide-gray-50 dark:divide-gray-800/50">
                  {[...Array(5)].map((_, i) => <UserRowSkeleton key={i} />)}
                </div>
              ) : users.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                  <div className="w-14 h-14 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-3">
                    <UserPlus size={24} className="text-gray-400" />
                  </div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {type === 'followers' ? 'No followers yet' : 'Not following anyone yet'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50 dark:divide-gray-800/50">
                  {users.map(user => (
                    <UserRow
                      key={user.id}
                      user={user}
                      currentUserId={currentUser?.id}
                      onClose={onClose}
                      onFollowToggle={(id, isFollowing) => followMutation.mutate({ id, isFollowing })}
                      isFollowPending={followMutation.isPending}
                    />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
