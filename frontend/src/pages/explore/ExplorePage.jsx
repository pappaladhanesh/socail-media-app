import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, BadgeCheck, UserPlus, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

import { searchUsers, getSuggested, toggleFollow } from '../../api/users.api';
import { getTrending } from '../../api/posts.api';
import { PostCard } from '../../components/posts/PostCard';
import { PostCardSkeleton } from '../../components/ui/Skeleton';
import { useAuthStore } from '../../store/authStore';

// ─── User Card ────────────────────────────────────────────────
function UserCard({ user, onFollow }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 hover:shadow-sm transition-shadow">
      <Link to={`/profile/${user.username}`} className="flex-shrink-0">
        <div className="w-11 h-11 rounded-full bg-brand-500 flex items-center justify-center text-white font-bold overflow-hidden">
          {user.avatarUrl
            ? <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
            : (user.fullName?.[0] ?? 'U')}
        </div>
      </Link>
      <Link to={`/profile/${user.username}`} className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user.fullName}</p>
          {user.isVerified && <BadgeCheck size={13} className="text-brand-500 flex-shrink-0" />}
        </div>
        <p className="text-xs text-gray-400 truncate">@{user.username}</p>
      </Link>
      <button
        onClick={() => onFollow(user.id)}
        className="flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-brand-500 text-white hover:bg-brand-600 transition-colors"
      >
        <UserPlus size={12} />
        Follow
      </button>
    </div>
  );
}

// ─── Skeleton ────────────────────────────────────────────────
function UserCardSkeleton() {
  return (
    <div className="flex items-center gap-3 p-3 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 animate-pulse">
      <div className="w-11 h-11 rounded-full bg-gray-200 dark:bg-gray-700 flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-28" />
        <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded w-20" />
      </div>
      <div className="h-7 w-16 bg-gray-200 dark:bg-gray-700 rounded-full" />
    </div>
  );
}

export default function ExplorePage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const queryClient = useQueryClient();
  const currentUser = useAuthStore(s => s.user);

  // Debounce search
  let debounceTimer;
  const handleSearch = (e) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => setDebouncedQuery(val), 350);
  };

  // Suggested users
  const { data: suggestedData, isLoading: suggestedLoading } = useQuery({
    queryKey: ['suggested-users'],
    queryFn: getSuggested,
    select: res => res.data?.data?.users ?? [],
    staleTime: 1000 * 60 * 2,
  });

  // Search results
  const { data: searchData, isLoading: searchLoading } = useQuery({
    queryKey: ['user-search', debouncedQuery],
    queryFn: () => searchUsers(debouncedQuery),
    select: res => res.data?.data?.users ?? [],
    enabled: debouncedQuery.trim().length >= 1,
  });

  // Trending posts
  const { data: trendingData, isLoading: trendingLoading } = useQuery({
    queryKey: ['trending'],
    queryFn: getTrending,
    select: res => res.data?.data?.posts ?? [],
    staleTime: 1000 * 60 * 5,
  });

  const followMutation = useMutation({
    mutationFn: (id) => toggleFollow(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suggested-users'] });
      queryClient.invalidateQueries({ queryKey: ['user-search'] });
      toast.success('Follow status updated');
    },
    onError: () => toast.error('Failed to follow user'),
  });

  const isSearching = debouncedQuery.trim().length >= 1;
  const displayUsers = isSearching ? (searchData ?? []) : (suggestedData ?? []);
  const usersLoading = isSearching ? searchLoading : suggestedLoading;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-8">

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <input
          type="text"
          value={query}
          onChange={handleSearch}
          placeholder="Search people..."
          className="w-full pl-11 pr-4 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-gray-900 dark:text-white placeholder-gray-400 shadow-sm"
        />
      </div>

      {/* Users section */}
      <section>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">
          {isSearching ? 'Search Results' : 'People You May Know'}
        </h2>

        {usersLoading ? (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => <UserCardSkeleton key={i} />)}
          </div>
        ) : displayUsers.length === 0 ? (
          <div className="text-center py-10">
            <UserPlus size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-400 text-sm">
              {isSearching ? `No users found for "${debouncedQuery}"` : 'No suggestions right now.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {displayUsers
              .filter(u => u.id !== currentUser?.id)
              .map(u => (
                <UserCard key={u.id} user={u} onFollow={(id) => followMutation.mutate(id)} />
              ))}
          </div>
        )}
      </section>

      {/* Trending Posts */}
      {!isSearching && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={18} className="text-brand-500" />
            <h2 className="text-base font-bold text-gray-900 dark:text-white">Trending</h2>
          </div>

          {trendingLoading ? (
            <div className="space-y-4">
              {[...Array(2)].map((_, i) => <PostCardSkeleton key={i} />)}
            </div>
          ) : !trendingData?.length ? (
            <div className="text-center py-8">
              <TrendingUp size={36} className="mx-auto text-gray-300 dark:text-gray-600 mb-2" />
              <p className="text-gray-400 text-sm">Nothing trending right now.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {trendingData.map(post => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
