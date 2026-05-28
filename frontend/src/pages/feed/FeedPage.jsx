import { useCallback } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { getFeed } from '../../api/posts.api';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { PostCardSkeleton } from '../../components/ui/Skeleton';
import { PostCard } from '../../components/posts/PostCard';
import { CreatePost } from '../../components/posts/CreatePost';

export default function FeedPage() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError } = useInfiniteQuery({
    queryKey: ['feed'],
    queryFn: ({ pageParam }) => getFeed({ pageParam }),
    getNextPageParam: (lastPage) => lastPage.data?.data?.hasMore ? lastPage.data?.data?.nextCursor : undefined,
  });
  
  const loadMore = useCallback(() => { 
    if (!isFetchingNextPage && hasNextPage) fetchNextPage(); 
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  
  const sentinelRef = useInfiniteScroll(loadMore, !!hasNextPage);
  const posts = data?.pages.flatMap(p => p.data?.data?.posts ?? []) ?? [];
  
  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      
      {/* Create Post Section */}
      <CreatePost />

      {/* Feed Section */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <PostCardSkeleton key={i} />)}
        </div>
      ) : isError ? (
        <div className="text-center py-12 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <p className="text-gray-400">Could not load feed — check your API connection.</p>
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <div className="text-5xl mb-3">👋</div>
          <p className="text-gray-500">Your feed is empty. Follow some people or write a post!</p>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {posts.map(post => (
              <motion.div 
                key={post.id} 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                exit={{ opacity: 0 }}
                layout
              >
                <PostCard post={post} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      
      <div ref={sentinelRef} className="py-2">
        {isFetchingNextPage && <PostCardSkeleton />}
      </div>
      
    </div>
  );
}
