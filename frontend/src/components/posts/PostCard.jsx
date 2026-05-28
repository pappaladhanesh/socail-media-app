import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  BadgeCheck,
} from 'lucide-react';
import { likePost, bookmarkPost } from '../../api/posts.api';
import { CommentSheet } from './CommentSheet';

export function PostCard({ post, onUnbookmark }) {
  const [commentOpen, setCommentOpen] = useState(false);
  const queryClient = useQueryClient();

  // ─── Like ────────────────────────────────────────────────
  const likeMutation = useMutation({
    mutationFn: () => likePost(post.id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['feed'] });
      const prev = queryClient.getQueryData(['feed']);
      queryClient.setQueryData(['feed'], (old) => patchPost(old, post.id, (p) => ({
        ...p,
        isLiked:    !p.isLiked,
        likesCount: p.likesCount + (p.isLiked ? -1 : 1),
      })));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev !== undefined) queryClient.setQueryData(['feed'], ctx.prev);
    },
  });

  // ─── Bookmark ────────────────────────────────────────────
  const bookmarkMutation = useMutation({
    mutationFn: () => bookmarkPost(post.id),
    onMutate: async () => {
      const willUnbookmark = post.isBookmarked;

      await queryClient.cancelQueries({ queryKey: ['feed'] });
      await queryClient.cancelQueries({ queryKey: ['saved-posts'] });
      const prevFeed  = queryClient.getQueryData(['feed']);
      const prevSaved = queryClient.getQueryData(['saved-posts']);

      queryClient.setQueryData(['feed'], (old) => patchPost(old, post.id, (p) => ({
        ...p,
        isBookmarked: !p.isBookmarked,
        savesCount:   Math.max(0, p.savesCount + (p.isBookmarked ? -1 : 1)),
      })));

      if (willUnbookmark) {
        queryClient.setQueryData(['saved-posts'], (old) => removePost(old, post.id));
        onUnbookmark?.();
      }

      return { prevFeed, prevSaved, willUnbookmark };
    },

    onSuccess: (response, _variables, context) => {
      const serverBookmarked = response?.data?.data?.bookmarked ?? !context?.willUnbookmark;
      queryClient.setQueryData(['feed'], (old) => patchPost(old, post.id, (p) => ({
        ...p,
        isBookmarked: serverBookmarked,
      })));
      queryClient.invalidateQueries({ queryKey: ['saved-posts'] });
    },

    onError: (_e, _v, ctx) => {
      if (ctx?.prevFeed  !== undefined) queryClient.setQueryData(['feed'],        ctx.prevFeed);
      if (ctx?.prevSaved !== undefined) queryClient.setQueryData(['saved-posts'], ctx.prevSaved);
    },
  });

  const date = new Date(post.createdAt).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric',
  });

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: post.content, url: window.location.origin + '/post/' + post.id });
      } else {
        await navigator.clipboard.writeText(window.location.origin + '/post/' + post.id);
      }
    } catch { /* user cancelled */ }
  };

  return (
    <>
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm transition-shadow hover:shadow-md">
        {/* Author */}
        <Link to={`/profile/${post.author?.username}`} className="flex items-center gap-3 mb-3 group">
          <div className="w-10 h-10 rounded-full bg-brand-500 flex items-center justify-center text-white font-bold overflow-hidden flex-shrink-0 group-hover:ring-2 group-hover:ring-brand-500/30 transition-all">
            {post.author?.avatarUrl
              ? <img src={post.author.avatarUrl} alt="" className="w-full h-full object-cover" />
              : (post.author?.fullName?.[0] ?? 'U')}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm text-gray-900 dark:text-white truncate group-hover:underline">
                {post.author?.fullName}
              </span>
              {post.author?.isVerified && (
                <BadgeCheck size={14} className="text-brand-500 flex-shrink-0" />
              )}
              <span className="text-xs text-gray-400 flex-shrink-0">· {date}</span>
            </div>
            <p className="text-xs text-gray-400 truncate">@{post.author?.username}</p>
          </div>
        </Link>

        {/* Content */}
        {post.content && (
          <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed mb-4 whitespace-pre-wrap">
            {post.content}
          </p>
        )}

        {/* Media */}
        {post.mediaUrls?.length > 0 && (
          <div className="mb-4 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800">
            {post.mediaTypes?.[0] === 'VIDEO'
              ? <video src={post.mediaUrls[0]} controls className="w-full max-h-[500px] object-cover" />
              : <img src={post.mediaUrls[0]} alt="Post" className="w-full max-h-[500px] object-cover" />}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center pt-3 border-t border-gray-100 dark:border-gray-800">
          {/* Like */}
          <button
            onClick={(e) => { e.preventDefault(); likeMutation.mutate(); }}
            disabled={likeMutation.isPending}
            className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 disabled:opacity-60
              ${post.isLiked
                ? 'text-rose-500 bg-rose-50 dark:bg-rose-900/20'
                : 'text-gray-500 dark:text-gray-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20'
              }`}
          >
            <Heart
              size={18}
              className={`transition-all duration-200 group-hover:scale-110 group-active:scale-90
                ${post.isLiked ? 'fill-rose-500 scale-110' : ''}`}
            />
            <span>{post.likesCount ?? 0}</span>
          </button>

          {/* Comment */}
          <button
            onClick={(e) => { e.preventDefault(); setCommentOpen(true); }}
            className="group flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200
              text-gray-500 dark:text-gray-400 hover:text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-900/20"
          >
            <MessageCircle
              size={18}
              className="transition-transform duration-200 group-hover:scale-110 group-active:scale-90"
            />
            <span>{post.commentsCount ?? 0}</span>
          </button>

          {/* Bookmark */}
          <button
            onClick={(e) => { e.preventDefault(); bookmarkMutation.mutate(); }}
            disabled={bookmarkMutation.isPending}
            className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 disabled:opacity-60
              ${post.isBookmarked
                ? 'text-amber-500 bg-amber-50 dark:bg-amber-900/20'
                : 'text-gray-500 dark:text-gray-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20'
              }`}
          >
            <Bookmark
              size={18}
              className={`transition-all duration-200 group-hover:scale-110 group-active:scale-90
                ${post.isBookmarked ? 'fill-amber-500 scale-110' : ''}`}
            />
          </button>

          {/* Share (pushed to the right) */}
          <button
            onClick={(e) => { e.preventDefault(); handleShare(); }}
            className="group flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ml-auto
              text-gray-500 dark:text-gray-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-900/20"
          >
            <Share2
              size={18}
              className="transition-transform duration-200 group-hover:scale-110 group-active:scale-90"
            />
          </button>
        </div>
      </div>

      {/* Comment sheet */}
      <CommentSheet
        postId={post.id}
        isOpen={commentOpen}
        onClose={() => setCommentOpen(false)}
        initialCount={post.commentsCount}
      />
    </>
  );
}

// ─── Helper: immutably patch a post inside the infinite feed cache
function patchPost(old, postId, updater) {
  if (!old?.pages?.length) return old;
  return {
    ...old,
    pages: old.pages.map(page => ({
      ...page,
      data: {
        ...page.data,
        data: {
          ...page.data?.data,
          posts: (page.data?.data?.posts ?? []).map(p => p.id === postId ? updater(p) : p),
        }
      },
    })),
  };
}

// ─── Helper: remove a post from any paginated cache ───────────
function removePost(old, postId) {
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
        }
      },
    })),
  };
}
