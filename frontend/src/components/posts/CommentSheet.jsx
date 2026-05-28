import { useState, useRef, useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { getComments, createComment, deleteComment } from '../../api/comments.api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

// ─── Single comment row ──────────────────────────────────────
function CommentRow({ comment, postId, onDelete }) {
  const user = useAuthStore(s => s.user);
  const isOwn = user?.id === comment.author?.id;
  const date  = new Date(comment.createdAt).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric',
  });

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      className="flex gap-3 group"
    >
      <div className="w-8 h-8 rounded-full bg-brand-500 flex-shrink-0 flex items-center justify-center text-white text-xs font-bold overflow-hidden">
        {comment.author?.avatarUrl
          ? <img src={comment.author.avatarUrl} alt="" className="w-full h-full object-cover" />
          : (comment.author?.fullName?.[0] ?? 'U')}
      </div>
      <div className="flex-1 min-w-0">
        <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl px-3 py-2">
          <span className="font-semibold text-xs text-gray-900 dark:text-white mr-2">
            {comment.author?.fullName}
          </span>
          <span className="text-sm text-gray-700 dark:text-gray-300 break-words">
            {comment.content}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-1 ml-1">
          <span className="text-xs text-gray-400">{date}</span>
          {isOwn && (
            <button
              onClick={() => onDelete(comment.id)}
              className="text-xs text-gray-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
            >
              Delete
            </button>
          )}
        </div>
        {/* Nested replies (up to 3 shown) */}
        {comment.replies?.length > 0 && (
          <div className="mt-2 space-y-2 ml-2 border-l-2 border-gray-100 dark:border-gray-700 pl-3">
            {comment.replies.map(reply => (
              <div key={reply.id} className="flex gap-2">
                <div className="w-6 h-6 rounded-full bg-brand-400 flex-shrink-0 flex items-center justify-center text-white text-xs overflow-hidden">
                  {reply.author?.avatarUrl
                    ? <img src={reply.author.avatarUrl} alt="" className="w-full h-full object-cover" />
                    : (reply.author?.fullName?.[0] ?? 'U')}
                </div>
                <div className="flex-1 bg-gray-50 dark:bg-gray-800 rounded-xl px-3 py-1.5">
                  <span className="font-semibold text-xs text-gray-900 dark:text-white mr-2">
                    {reply.author?.fullName}
                  </span>
                  <span className="text-xs text-gray-700 dark:text-gray-300">{reply.content}</span>
                </div>
              </div>
            ))}
            {(comment._count?.replies ?? 0) > 3 && (
              <p className="text-xs text-brand-500 ml-2">
                +{comment._count.replies - 3} more replies
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Main CommentSheet ────────────────────────────────────────
export function CommentSheet({ postId, isOpen, onClose, initialCount = 0 }) {
  const [text, setText] = useState('');
  const inputRef  = useRef(null);
  const listRef   = useRef(null);
  const user      = useAuthStore(s => s.user);
  const queryClient = useQueryClient();
  const QK = ['comments', postId];

  // Focus input when sheet opens
  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 300);
  }, [isOpen]);

  // ── Fetch comments with infinite scroll ──────────────────
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteQuery({
      queryKey:  QK,
      queryFn:   ({ pageParam }) => getComments(postId, { pageParam }),
      getNextPageParam: (last) =>
        last.data?.data?.hasMore ? last.data?.data?.nextCursor : undefined,
      enabled: isOpen && !!postId,
      staleTime: 1000 * 30, // 30 s
    });

  const allComments = data?.pages.flatMap(p => p.data?.data?.comments ?? []) ?? [];

  // ── Create mutation with optimistic update ───────────────
  const createMutation = useMutation({
    mutationFn: (content) => createComment(postId, { content }),

    onMutate: async (content) => {
      const prev = queryClient.getQueryData(QK);
      await queryClient.cancelQueries({ queryKey: QK });
      setText('');

      const optimistic = {
        id: `opt-${Date.now()}`,
        content,
        createdAt: new Date().toISOString(),
        likesCount: 0,
        replies: [],
        _count: { replies: 0 },
        author: user,
      };

      queryClient.setQueryData(QK, (old) => {
        if (!old?.pages?.length) return old;
        const [first, ...rest] = old.pages;
        return {
          ...old,
          pages: [
            {
              ...first,
              data: {
                ...first.data,
                data: {
                  ...first.data?.data,
                  comments: [...(first.data?.data?.comments ?? []), optimistic],
                }
              },
            },
            ...rest,
          ],
        };
      });

      // Bump commentsCount in feed cache
      updateFeedCount(queryClient, postId, +1);

      return { prev };
    },

    onError: (_err, _content, context) => {
      toast.error('Failed to post comment');
      if (context?.prev !== undefined) {
        queryClient.setQueryData(QK, context.prev);
      }
      updateFeedCount(queryClient, postId, -1);
    },

    onSuccess: (response) => {
      const real = response?.data?.data?.comment;
      if (!real) return;
      // Swap optimistic with real record
      queryClient.setQueryData(QK, (old) => {
        if (!old?.pages?.length) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: {
              ...page.data,
              data: {
                ...page.data?.data,
                comments: (page.data?.data?.comments ?? []).map(c =>
                  typeof c.id === 'string' && c.id.startsWith('opt-') ? real : c
                ),
              }
            },
          })),
        };
      });
      // Scroll to bottom after posting
      setTimeout(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      }, 100);
    },
  });

  // ── Delete mutation ───────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: (id) => deleteComment(id),
    onMutate: async (id) => {
      const prev = queryClient.getQueryData(QK);
      await queryClient.cancelQueries({ queryKey: QK });
      queryClient.setQueryData(QK, (old) => {
        if (!old?.pages?.length) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: {
              ...page.data,
              data: {
                ...page.data?.data,
                comments: (page.data?.data?.comments ?? []).filter(c => c.id !== id),
              }
            },
          })),
        };
      });
      updateFeedCount(queryClient, postId, -1);
      return { prev };
    },
    onError: (_err, _id, context) => {
      toast.error('Failed to delete comment');
      if (context?.prev !== undefined) queryClient.setQueryData(QK, context.prev);
      updateFeedCount(queryClient, postId, +1);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim() || createMutation.isPending) return;
    createMutation.mutate(text.trim());
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
          />

          {/* Sheet */}
          <motion.div
            key="sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 rounded-t-3xl max-h-[80vh] flex flex-col shadow-2xl
                       md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl md:w-full md:max-w-lg md:max-h-[70vh]"
          >
            {/* Handle / Header */}
            <div className="flex-shrink-0 p-4 border-b border-gray-100 dark:border-gray-800">
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-3 md:hidden" />
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 dark:text-white">Comments</h3>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none p-1"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Comment list */}
            <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {isLoading ? (
                <div className="space-y-3">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                        <div className="h-3 w-full bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : allComments.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-3xl mb-2">💬</p>
                  <p className="text-gray-400 text-sm">No comments yet. Be the first!</p>
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {allComments.map(c => (
                    <CommentRow
                      key={c.id}
                      comment={c}
                      postId={postId}
                      onDelete={(id) => deleteMutation.mutate(id)}
                    />
                  ))}
                </AnimatePresence>
              )}
              {hasNextPage && (
                <button
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="w-full text-sm text-brand-500 py-2"
                >
                  {isFetchingNextPage ? 'Loading…' : 'Load more'}
                </button>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="flex-shrink-0 p-3 border-t border-gray-100 dark:border-gray-800 flex gap-2 items-center"
            >
              <div className="w-8 h-8 rounded-full bg-brand-500 flex-shrink-0 flex items-center justify-center text-white text-xs overflow-hidden">
                {user?.avatarUrl
                  ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                  : (user?.fullName?.[0] ?? 'U')}
              </div>
              <input
                ref={inputRef}
                type="text"
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Write a comment…"
                disabled={createMutation.isPending}
                className="flex-1 bg-gray-100 dark:bg-gray-800 rounded-full px-4 py-2 text-sm outline-none text-gray-900 dark:text-white placeholder-gray-400"
              />
              <button
                type="submit"
                disabled={!text.trim() || createMutation.isPending}
                className="bg-brand-500 hover:bg-brand-600 text-white rounded-full w-9 h-9 flex items-center justify-center transition-colors disabled:opacity-50 text-lg"
              >
                {createMutation.isPending ? '…' : '➤'}
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Helper: update commentsCount in the infinite feed cache ──
function updateFeedCount(queryClient, postId, delta) {
  queryClient.setQueryData(['feed'], (old) => {
    if (!old?.pages?.length) return old;
    return {
      ...old,
      pages: old.pages.map(page => ({
        ...page,
        data: {
          ...page.data,
          data: {
            ...page.data?.data,
            posts: (page.data?.data?.posts ?? []).map(p =>
              p.id === postId
                ? { ...p, commentsCount: Math.max(0, (p.commentsCount ?? 0) + delta) }
                : p
            ),
          }
        },
      })),
    };
  });
}
