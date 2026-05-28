import { useCallback } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Bookmark } from 'lucide-react';
import { getSavedPosts } from '../../api/posts.api';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { PostCardSkeleton } from '../../components/ui/Skeleton';
import { PostCard } from '../../components/posts/PostCard';

export default function SavedPostsPage() {
  const queryClient = useQueryClient();

  const {
    data, fetchNextPage, hasNextPage,
    isFetchingNextPage, isLoading, isError,
  } = useInfiniteQuery({
    queryKey: ['saved-posts'],
    queryFn:  ({ pageParam }) => getSavedPosts({ pageParam }),
    getNextPageParam: (last) =>
      last.data?.data?.hasMore ? last.data?.data?.nextCursor : undefined,
    staleTime: 0,           // always refetch on mount
    refetchOnMount: 'always',
  });

  const loadMore = useCallback(() => {
    if (!isFetchingNextPage && hasNextPage) fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const sentinelRef = useInfiniteScroll(loadMore, !!hasNextPage);
  const posts = data?.pages.flatMap(p => p.data?.data?.posts ?? []) ?? [];

  // When a post is unbookmarked from this page, remove it from the saved cache
  // (PostCard's bookmark mutation updates ['feed'] — we also need to update ['saved-posts'])
  const handleUnbookmark = (postId) => {
    queryClient.setQueryData(['saved-posts'], (old) => {
      if (!old?.pages?.length) return old;
      return {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          data: {
            ...page.data,
            data: {
              ...page.data?.data,
              posts: (page.data?.data?.posts ?? []).filter(p => p.id !== postId),
            },
          },
        })),
      };
    });
  };


  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
          <Bookmark className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Saved Posts</h1>
          <p className="text-sm text-gray-500">Posts you've bookmarked</p>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <PostCardSkeleton key={i} />)}
        </div>
      ) : isError ? (
        <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <p className="text-4xl mb-3">⚠️</p>
          <p className="text-gray-500">Couldn't load saved posts. Please try again.</p>
        </div>
      ) : posts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-20 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800"
        >
          <div className="text-5xl mb-4">🔖</div>
          <h3 className="font-semibold text-gray-900 dark:text-white mb-1">No saved posts yet</h3>
          <p className="text-sm text-gray-500">Tap the bookmark icon on any post to save it here.</p>
        </motion.div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {posts.map(post => (
              <motion.div
                key={post.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
              >
                <PostCard
                  post={post}
                  onUnbookmark={() => handleUnbookmark(post.id)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Infinite scroll sentinel */}
      <div ref={sentinelRef} className="py-2">
        {isFetchingNextPage && <PostCardSkeleton />}
      </div>
    </div>
  );
}
