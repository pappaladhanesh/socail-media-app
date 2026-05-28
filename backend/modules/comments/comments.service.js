import prisma from '../../config/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { emitNotification } from '../../config/socket.js';

const AUTHOR_SELECT = {
  id: true,
  username: true,
  fullName: true,
  avatarUrl: true,
  isVerified: true,
};

// ─── Get comments for a post ───────────────────────────────────
// Cursor-based, newest-first, top-level only (parentId IS NULL).
// Replies are nested one level via `replies` include.
export const getComments = async (postId, { cursor, limit = 20 }) => {
  const take = Math.min(parseInt(limit, 10), 50);

  const comments = await prisma.comment.findMany({
    where:   { postId, parentId: null },
    take:    take + 1,
    skip:    cursor ? 1 : 0,
    cursor:  cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'asc' },
    select: {
      id:         true,
      content:    true,
      likesCount: true,
      createdAt:  true,
      author: { select: AUTHOR_SELECT },
      replies: {
        take:    3,
        orderBy: { createdAt: 'asc' },
        select: {
          id:         true,
          content:    true,
          likesCount: true,
          createdAt:  true,
          author: { select: AUTHOR_SELECT },
        },
      },
      _count: { select: { replies: true } },
    },
  });

  const hasMore = comments.length > take;
  const page    = hasMore ? comments.slice(0, -1) : comments;

  return {
    comments:   page,
    nextCursor: hasMore ? page[page.length - 1].id : null,
    hasMore,
  };
};

// ─── Create a comment ─────────────────────────────────────────
export const createComment = async (userId, postId, { content, parentId }) => {
  return await prisma.$transaction(async (tx) => {
    // Validate post exists and is not deleted
    const post = await tx.post.findUnique({
      where:  { id: postId },
      select: { id: true, isDeleted: true, authorId: true },
    });
    if (!post || post.isDeleted) throw new ApiError(404, 'Post not found');

    // If replying, validate the parent comment belongs to this post
    if (parentId) {
      const parent = await tx.comment.findUnique({
        where:  { id: parentId },
        select: { id: true, postId: true },
      });
      if (!parent || parent.postId !== postId) {
        throw new ApiError(400, 'Invalid parent comment');
      }
    }

    // Create the comment
    const comment = await tx.comment.create({
      data: { postId, authorId: userId, content: content.trim(), parentId: parentId ?? null },
      select: {
        id:         true,
        content:    true,
        likesCount: true,
        createdAt:  true,
        parentId:   true,
        author: { select: AUTHOR_SELECT },
      },
    });

    // Atomically increment post commentsCount
    await tx.post.update({
      where: { id: postId },
      data:  { commentsCount: { increment: 1 } },
    });

    if (post.authorId !== userId) {
      const notification = await tx.notification.create({
        data: {
          recipientId: post.authorId,
          actorId: userId,
          type: 'COMMENT',
          entityId: postId
        },
        include: {
          actor: { select: { id: true, username: true, avatarUrl: true, fullName: true } }
        }
      });
      emitNotification(post.authorId, notification);
    }

    return comment;
  });
};

// ─── Delete a comment ─────────────────────────────────────────
export const deleteComment = async (commentId, userId) => {
  return await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.findUnique({
      where:  { id: commentId },
      select: { id: true, authorId: true, postId: true, parentId: true },
    });
    if (!comment)              throw new ApiError(404, 'Comment not found');
    if (comment.authorId !== userId) throw new ApiError(403, 'Not authorized to delete this comment');

    // Delete comment (cascade deletes replies via DB constraint)
    await tx.comment.delete({ where: { id: commentId } });

    // Decrement post commentsCount (best-effort — don't fail the tx if post is gone)
    await tx.post.update({
      where: { id: comment.postId },
      data:  { commentsCount: { decrement: 1 } },
    }).catch(() => {});
  });
};
