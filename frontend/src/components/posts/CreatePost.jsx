import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createPost } from '../../api/posts.api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

export function CreatePost() {
  const [content, setContent] = useState('');
  const user = useAuthStore(state => state.user);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (formData) => createPost(formData),

    onMutate: async (formData) => {
      // ── 1. Snapshot BEFORE any await — guarantees context is always
      //       defined in onError even if a subsequent line throws.
      const previousFeed = queryClient.getQueryData(['feed']);

      // ── 2. Cancel in-flight refetches so they don't stomp our update
      await queryClient.cancelQueries({ queryKey: ['feed'] });

      // ── 3. Clear textarea immediately (snappy UX)
      setContent('');

      // ── 4. Push an optimistic placeholder to the top of the first page
      const optimisticPost = {
        id: `optimistic-${Date.now()}`,
        content: formData.get('content'),
        author: user,
        createdAt: new Date().toISOString(),
        likesCount: 0,
        commentsCount: 0,
        savesCount: 0,
        repostsCount: 0,
        mediaUrls: [],
        mediaTypes: [],
        hashtags: [],
        isLiked: false,
        isBookmarked: false,
      };

      queryClient.setQueryData(['feed'], (old) => {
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
                  posts: [optimisticPost, ...(first.data?.data?.posts ?? [])],
                }
              },
            },
            ...rest,
          ],
        };
      });

      return { previousFeed };
    },

    onError: (_err, _variables, context) => {
      toast.error('Failed to create post. Please try again.');
      // Safely roll back — context may be undefined if onMutate itself threw
      if (context?.previousFeed !== undefined) {
        queryClient.setQueryData(['feed'], context.previousFeed);
      }
    },

    onSuccess: (response) => {
      const realPost = response?.data?.data?.post;

      if (!realPost) {
        // Backend returned nothing — fall back to a full refetch
        queryClient.invalidateQueries({ queryKey: ['feed'] });
        return;
      }

      // ── Atomically swap the FIRST optimistic placeholder with the real
      //    Prisma record. We do NOT invalidate: the cache is now fully
      //    correct. A browser refresh will load the post from PostgreSQL.
      queryClient.setQueryData(['feed'], (old) => {
        if (!old?.pages?.length) return old;

        let swapped = false; // only replace the first match

        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            data: {
              ...page.data,
              data: {
                ...page.data?.data,
                posts: (page.data?.data?.posts ?? []).map((p) => {
                  if (
                    !swapped &&
                    typeof p.id === 'string' &&
                    p.id.startsWith('optimistic-')
                  ) {
                    swapped = true;
                    return realPost; // already has isLiked/isBookmarked from backend
                  }
                  return p;
                }),
              }
            },
          })),
        };
      });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!content.trim() || mutation.isPending) return;
    const formData = new FormData();
    formData.append('content', content.trim());
    mutation.mutate(formData);
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4 shadow-sm">
      <div className="flex gap-4">
        <div className="w-10 h-10 rounded-full bg-brand-500 flex-shrink-0 flex items-center justify-center text-white font-bold overflow-hidden">
          {user?.avatarUrl
            ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
            : (user?.fullName?.[0] ?? 'U')}
        </div>
        <form onSubmit={handleSubmit} className="flex-1">
          <textarea
            className="w-full bg-transparent resize-none outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 min-h-[60px]"
            placeholder="What's happening?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={mutation.isPending}
            maxLength={500}
          />
          <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <div className="text-xs text-gray-400">
              {content.length}/500
            </div>
            <button
              type="submit"
              disabled={!content.trim() || mutation.isPending}
              className="bg-brand-500 hover:bg-brand-600 text-white px-5 py-1.5 rounded-full font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {mutation.isPending ? 'Posting…' : 'Post'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
