import { useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  useQuery, useInfiniteQuery, useMutation, useQueryClient,
} from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Link as LinkIcon, Calendar, BadgeCheck } from 'lucide-react';
import toast from 'react-hot-toast';

import { getProfile, toggleFollow } from '../../api/users.api';
import { getUserPosts } from '../../api/posts.api';
import { startDM } from '../../api/messages.api';
import { useAuthStore } from '../../store/authStore';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';

import { PostCard } from '../../components/posts/PostCard';
import { PostCardSkeleton } from '../../components/ui/Skeleton';
import EditProfileModal from './EditProfileModal';
import FollowListModal from './FollowListModal';

// ─── Profile header skeleton ─────────────────────────────────
function ProfileSkeleton() {
  return (
    <div className="max-w-2xl mx-auto animate-pulse">
      <div className="h-40 md:h-48 bg-gray-200 dark:bg-gray-800 rounded-b-xl" />
      <div className="px-4 sm:px-6 pb-6 border-b border-gray-100 dark:border-gray-800">
        <div className="flex justify-between items-end -mt-12 mb-4">
          <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-gray-300 dark:bg-gray-700 border-4 border-white dark:border-gray-950" />
          <div className="h-9 w-28 bg-gray-200 dark:bg-gray-700 rounded-full mb-2" />
        </div>
        <div className="space-y-2 mb-4">
          <div className="h-5 bg-gray-200 dark:bg-gray-800 rounded w-40" />
          <div className="h-3.5 bg-gray-100 dark:bg-gray-800 rounded w-24" />
        </div>
        <div className="h-3.5 bg-gray-100 dark:bg-gray-800 rounded w-3/4 mb-2" />
        <div className="h-3.5 bg-gray-100 dark:bg-gray-800 rounded w-1/2 mb-5" />
        <div className="flex gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { id: username } = useParams();
  const queryClient  = useQueryClient();
  const navigate     = useNavigate();
  const currentUser  = useAuthStore(s => s.user);
  const isOwnProfile = currentUser?.username === username;

  // ── Modal state ─────────────────────────────────────────────
  const [editOpen,       setEditOpen]       = useState(false);
  const [followListType, setFollowListType] = useState(null); // 'followers' | 'following' | null

  // ── Profile query ────────────────────────────────────────────
  const {
    data: profileData,
    isLoading: profileLoading,
    isError:   profileError,
  } = useQuery({
    queryKey: ['profile', username],
    queryFn:  () => getProfile(username),
    retry: false,
    staleTime: 1000 * 60, // 1 min — fresh enough without hammering the API
  });

  // Raw response is cached; we derive the profile object here
  const profile = profileData?.data?.data?.profile ?? null;

  // ── User posts (infinite) ────────────────────────────────────
  const {
    data: postsData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: postsLoading,
  } = useInfiniteQuery({
    queryKey: ['user-posts', username],
    queryFn:  ({ pageParam }) => getUserPosts(username, { pageParam }),
    getNextPageParam: (last) =>
      last.data?.data?.hasMore ? last.data?.data?.nextCursor : undefined,
    enabled: !!profile,
    staleTime: 1000 * 60,
  });

  const loadMore = useCallback(() => {
    if (!isFetchingNextPage && hasNextPage) fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const sentinelRef = useInfiniteScroll(loadMore, !!hasNextPage);
  const posts = useMemo(
    () => postsData?.pages.flatMap(p => p.data?.data?.posts ?? []) ?? [],
    [postsData],
  );

  // ── Follow mutation ──────────────────────────────────────────
  const followMutation = useMutation({
    mutationFn: () => toggleFollow(profile.id),

    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['profile', username] });
      const prev = queryClient.getQueryData(['profile', username]);

      // Optimistic update in raw cache
      queryClient.setQueryData(['profile', username], (old) => {
        if (!old) return old;
        const p = old.data?.data?.profile;
        if (!p) return old;
        const nowFollowing = !p.isFollowing;
        return {
          ...old,
          data: {
            ...old.data,
            data: {
              ...old.data.data,
              profile: {
                ...p,
                isFollowing:    nowFollowing,
                followersCount: p.followersCount + (nowFollowing ? 1 : -1),
              },
            },
          },
        };
      });

      return { prev };
    },

    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['profile', username], ctx.prev);
      toast.error('Failed to update follow status');
    },

    onSuccess: (res) => {
      const { action, followersCount } = res?.data?.data ?? {};
      // Reconcile optimistic count with authoritative server value
      queryClient.setQueryData(['profile', username], (old) => {
        if (!old) return old;
        const p = old.data?.data?.profile;
        if (!p) return old;
        return {
          ...old,
          data: {
            ...old.data,
            data: {
              ...old.data.data,
              profile: {
                ...p,
                isFollowing:    action === 'followed',
                followersCount: followersCount ?? p.followersCount,
              },
            },
          },
        };
      });
      toast.success(action === 'followed' ? 'Following!' : 'Unfollowed');
    },

    onSettled: () => {
      // Always refresh suggested-users so the explore page stays consistent
      queryClient.invalidateQueries({ queryKey: ['suggested-users'] });
      // Refresh follow lists if they're open
      queryClient.invalidateQueries({ queryKey: ['follow-list', profile?.id] });
    },
  });

  // ── DM mutation ──────────────────────────────────────────────
  const dmMutation = useMutation({
    mutationFn: () => startDM(profile.id),
    onSuccess: (res) => {
      // The backend returns { data: { conversationId: "..." } }
      const convId = res.data?.data?.conversationId;
      if (convId) {
        navigate('/chat', { state: { selected: convId } });
      } else {
        navigate('/chat');
      }
    },
    onError: () => toast.error('Failed to start conversation'),
  });

  // ── Render states ────────────────────────────────────────────
  if (profileLoading) return <ProfileSkeleton />;

  if (profileError || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="text-6xl mb-4">🤷</div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">User not found</h1>
        <p className="text-gray-500 mb-6">
          The profile you're looking for doesn't exist or has been removed.
        </p>
        <button
          onClick={() => navigate('/')}
          className="px-6 py-2 bg-brand-500 text-white rounded-full font-medium hover:bg-brand-600 transition-colors"
        >
          Back to Feed
        </button>
      </div>
    );
  }

  const joinDate = new Date(profile.createdAt).toLocaleDateString(undefined, {
    month: 'long', year: 'numeric',
  });

  return (
    <div className="max-w-2xl mx-auto pb-12">

      {/* Cover */}
      <div className="h-40 md:h-48 w-full bg-gradient-to-r from-brand-400 to-brand-600 rounded-b-xl relative overflow-hidden">
        {profile.coverUrl && (
          <img src={profile.coverUrl} alt="Cover" className="w-full h-full object-cover opacity-80" />
        )}
      </div>

      {/* Profile header */}
      <div className="px-4 sm:px-6 relative pb-6 border-b border-gray-100 dark:border-gray-800">

        {/* Avatar + action button */}
        <div className="flex justify-between items-end -mt-12 sm:-mt-16 mb-4">
          <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-white dark:border-gray-950 bg-brand-500 flex items-center justify-center text-white text-3xl font-bold overflow-hidden relative z-10 shadow-sm">
            {profile.avatarUrl
              ? <img src={profile.avatarUrl} alt={profile.username} className="w-full h-full object-cover" />
              : (profile.fullName?.[0] ?? 'U')}
          </div>

          <div className="pb-2">
            {isOwnProfile ? (
              <button
                onClick={() => setEditOpen(true)}
                className="px-5 py-2 border border-gray-300 dark:border-gray-700 rounded-full font-medium text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                Edit Profile
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => dmMutation.mutate()}
                  disabled={dmMutation.isPending}
                  className="px-5 py-2 border border-gray-300 dark:border-gray-700 rounded-full font-medium text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-60"
                >
                  Message
                </button>
                <button
                  onClick={() => followMutation.mutate()}
                  disabled={followMutation.isPending}
                  className={`px-5 py-2 rounded-full font-medium text-sm transition-colors disabled:opacity-60 ${
                    profile.isFollowing
                      ? 'border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-red-500 hover:border-red-200'
                      : 'bg-brand-500 text-white hover:bg-brand-600'
                  }`}
                >
                  {profile.isFollowing ? 'Following' : 'Follow'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Name / username */}
        <div className="mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white leading-tight">
              {profile.fullName}
            </h1>
            {profile.isVerified && <BadgeCheck size={18} className="text-brand-500" />}
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">@{profile.username}</p>
        </div>

        {/* Bio */}
        {profile.bio && (
          <p className="text-sm sm:text-base text-gray-800 dark:text-gray-200 whitespace-pre-wrap mb-4 leading-relaxed">
            {profile.bio}
          </p>
        )}

        {/* Meta row */}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-gray-500 dark:text-gray-400 mb-5">
          {profile.location && (
            <div className="flex items-center gap-1.5">
              <MapPin size={14} className="flex-shrink-0" />
              <span>{profile.location}</span>
            </div>
          )}
          {profile.website && (
            <div className="flex items-center gap-1.5">
              <LinkIcon size={14} className="flex-shrink-0" />
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-500 hover:underline"
              >
                {profile.website.replace(/^https?:\/\//, '')}
              </a>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Calendar size={14} className="flex-shrink-0" />
            <span>Joined {joinDate}</span>
          </div>
        </div>

        {/* Stats — each is a clickable button that opens the follow list modal */}
        <div className="flex gap-6 text-sm sm:text-base">
          <div className="flex gap-1.5">
            <span className="font-bold text-gray-900 dark:text-white">{profile.postsCount}</span>
            <span className="text-gray-500">Posts</span>
          </div>

          <button
            onClick={() => setFollowListType('followers')}
            className="flex gap-1.5 hover:opacity-75 transition-opacity cursor-pointer"
          >
            <span className="font-bold text-gray-900 dark:text-white">{profile.followersCount}</span>
            <span className="text-gray-500">Followers</span>
          </button>

          <button
            onClick={() => setFollowListType('following')}
            className="flex gap-1.5 hover:opacity-75 transition-opacity cursor-pointer"
          >
            <span className="font-bold text-gray-900 dark:text-white">{profile.followingCount}</span>
            <span className="text-gray-500">Following</span>
          </button>
        </div>
      </div>

      {/* Posts feed */}
      <div className="px-4 sm:px-6 pt-6">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">Posts</h2>

        {postsLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <PostCardSkeleton key={i} />)}
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-14">
            <div className="text-5xl mb-3">📝</div>
            <p className="text-gray-400 text-sm">No posts yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {posts.map(post => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  layout
                >
                  <PostCard post={post} />
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={sentinelRef} className="py-2">
              {isFetchingNextPage && <PostCardSkeleton />}
            </div>
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {isOwnProfile && (
        <EditProfileModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          profile={profile}
        />
      )}

      {/* Followers / Following Modal */}
      <FollowListModal
        isOpen={!!followListType}
        onClose={() => setFollowListType(null)}
        userId={profile.id}
        type={followListType ?? 'followers'}
      />
    </div>
  );
}
