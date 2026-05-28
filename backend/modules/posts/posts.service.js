import prisma from '../../config/prisma.js';
import { uploadBuffer } from '../../config/cloudinary.js';
import { ApiError } from '../../utils/ApiError.js';
import { emitNotification } from '../../config/socket.js';

export const createPost = async (userId, { content, hashtags }, files = []) => {
  const uploadedUrls = [];
  const uploadedTypes = [];
  
  if (files && files.length > 0) {
    const uploaded = await Promise.all(
      files.map((file) => {
        const isVideo = file.mimetype.startsWith('video/');
        return uploadBuffer(file.buffer, {
          folder: `nexus/posts/${userId}`,
          resource_type: isVideo ? 'video' : 'image',
        });
      })
    );
    uploaded.forEach(res => {
      uploadedUrls.push(res.secure_url);
      uploadedTypes.push(res.resource_type.toUpperCase() === 'VIDEO' ? 'VIDEO' : 'IMAGE');
    });
  }

  const post = await prisma.post.create({
    data: {
      authorId: userId,
      content: content || null,
      hashtags: hashtags || [],
      mediaUrls: uploadedUrls,
      mediaTypes: uploadedTypes,
    },
    select: {
      id:           true,
      content:      true,
      hashtags:     true,
      mediaUrls:    true,
      mediaTypes:   true,
      isPublic:     true,
      isDeleted:    true,
      likesCount:   true,
      commentsCount:true,
      savesCount:   true,
      repostsCount: true,
      createdAt:    true,
      updatedAt:    true,
      author: {
        select: { id: true, username: true, fullName: true, avatarUrl: true, isVerified: true }
      }
    }
  });

  // Augment with feed-compatible fields so the frontend cache swap
  // produces a complete post object matching getFeed output shape
  return { ...post, isLiked: false, isBookmarked: false };
};

export const getFeed = async (userId, { cursor, limit = 15 }) => {
  const takeLimit = parseInt(limit, 10);
  
  // Custom cursor object for Prisma
  const cursorObj = cursor ? { id: cursor } : undefined;

  const posts = await prisma.post.findMany({
    where: {
      isDeleted: false,
      OR: [
        { authorId: userId },
        {
          author: {
            followers: {
              some: { followerId: userId }
            }
          }
        }
      ]
    },
    take: takeLimit + 1,
    skip: cursor ? 1 : 0, // skip the cursor itself
    cursor: cursorObj,
    orderBy: { createdAt: 'desc' },
    include: {
      author: { select: { id: true, username: true, fullName: true, avatarUrl: true, isVerified: true } },
      likes: { where: { userId }, select: { id: true } },
      bookmarks: { where: { userId }, select: { id: true } },
    }
  });

  const hasMore = posts.length > takeLimit;
  const feedPosts = hasMore ? posts.slice(0, -1) : posts;

  const formattedPosts = feedPosts.map(p => ({
    ...p,
    isLiked: p.likes.length > 0,
    isBookmarked: p.bookmarks.length > 0,
    likes: undefined,
    bookmarks: undefined
  }));

  return {
    posts: formattedPosts,
    nextCursor: hasMore ? feedPosts[feedPosts.length - 1].id : null,
    hasMore
  };
};

export const getTrendingPosts = async (userId, limit = 20) => {
  const posts = await prisma.post.findMany({
    where: {
      isDeleted: false,
      createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
    },
    take: parseInt(limit, 10),
    orderBy: [
      { likesCount: 'desc' },
      { commentsCount: 'desc' },
      { savesCount: 'desc' },
      { createdAt: 'desc' }
    ],
    include: {
      author: { select: { id: true, username: true, fullName: true, avatarUrl: true, isVerified: true } },
      likes: { where: { userId }, select: { id: true } },
      bookmarks: { where: { userId }, select: { id: true } },
    }
  });

  const formattedPosts = posts.map(p => ({
    ...p,
    isLiked: p.likes.length > 0,
    isBookmarked: p.bookmarks.length > 0,
    likes: undefined,
    bookmarks: undefined
  }));

  return formattedPosts;
};

export const deletePost = async (postId, userId) => {
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post || post.isDeleted) throw new ApiError(404, 'Post not found');
  if (post.authorId !== userId) throw new ApiError(403, 'Not authorized to delete this post');

  await prisma.post.update({
    where: { id: postId },
    data: { isDeleted: true }
  });
};

export const toggleLike = async (userId, postId) => {
  return await prisma.$transaction(async (tx) => {
    // 1. Ensure post exists and is not deleted
    const post = await tx.post.findUnique({ where: { id: postId }, select: { id: true, isDeleted: true, authorId: true }});
    if (!post || post.isDeleted) throw new ApiError(404, 'Post not found');

    const existing = await tx.like.findUnique({
      where: { userId_postId: { userId, postId } }
    });
    
    if (existing) {
      await tx.like.delete({ where: { id: existing.id } });
      await tx.post.update({
        where: { id: postId },
        data: { likesCount: { decrement: 1 } }
      });
      return { liked: false };
    } else {
      await tx.like.create({ data: { userId, postId } });
      await tx.post.update({
        where: { id: postId },
        data: { likesCount: { increment: 1 } }
      });

      if (post.authorId !== userId) {
        const notification = await tx.notification.create({
          data: {
            recipientId: post.authorId,
            actorId: userId,
            type: 'LIKE',
            entityId: postId
          },
          include: {
            actor: { select: { id: true, username: true, avatarUrl: true, fullName: true } }
          }
        });
        emitNotification(post.authorId, notification);
      }

      return { liked: true };
    }
  });
};

export const toggleBookmark = async (userId, postId) => {
  return await prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId }, select: { id: true, isDeleted: true }});
    if (!post || post.isDeleted) throw new ApiError(404, 'Post not found');

    const existing = await tx.bookmark.findUnique({
      where: { userId_postId: { userId, postId } }
    });
    
    if (existing) {
      await tx.bookmark.delete({ where: { id: existing.id } });
      await tx.post.update({
        where: { id: postId },
        data: { savesCount: { decrement: 1 } }
      });
      return { bookmarked: false };
    } else {
      await tx.bookmark.create({ data: { userId, postId } });
      await tx.post.update({
        where: { id: postId },
        data: { savesCount: { increment: 1 } }
      });
      return { bookmarked: true };
    }
  });
};

// ─── Get saved (bookmarked) posts for a user ─────────────────
export const getSavedPosts = async (userId, { cursor, limit = 15 }) => {
  const take = parseInt(limit, 10);

  // Cursor is a Bookmark.id, not Post.id — allows stable pagination
  const bookmarks = await prisma.bookmark.findMany({
    where:   { userId },
    take:    take + 1,
    skip:    cursor ? 1 : 0,
    cursor:  cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    select: {
      id:   true, // used as nextCursor
      post: {
        select: {
          id:           true,
          content:      true,
          hashtags:     true,
          mediaUrls:    true,
          mediaTypes:   true,
          isDeleted:    true,
          likesCount:   true,
          commentsCount:true,
          savesCount:   true,
          repostsCount: true,
          createdAt:    true,
          updatedAt:    true,
          author: {
            select: { id: true, username: true, fullName: true, avatarUrl: true, isVerified: true },
          },
          likes:     { where: { userId }, select: { id: true } },
          bookmarks: { where: { userId }, select: { id: true } },
        },
      },
    },
  });

  const hasMore = bookmarks.length > take;
  const page    = hasMore ? bookmarks.slice(0, -1) : bookmarks;

  const posts = page
    .filter(b => b.post && !b.post.isDeleted)
    .map(b => ({
      ...b.post,
      isLiked:      (b.post.likes?.length ?? 0) > 0,
      isBookmarked: true, // they are on the bookmarks page — always true
      likes:        undefined,
      bookmarks:    undefined,
      _bookmarkId:  b.id, // carry the bookmark cursor
    }));

  return {
    posts,
    nextCursor: hasMore ? page[page.length - 1].id : null,
    hasMore,
  };
};

// --- Get posts by user (for profile page) -----------------
export const getUserPosts = async (username, viewerId, { cursor, limit = 15 }) => {
  const takeLimit = parseInt(limit, 10);
  
  const targetUser = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (!targetUser) throw new ApiError(404, "User not found");

  const cursorObj = cursor ? { id: cursor } : undefined;

  const posts = await prisma.post.findMany({
    where: {
      authorId: targetUser.id,
      isDeleted: false,
    },
    take: takeLimit + 1,
    skip: cursor ? 1 : 0,
    cursor: cursorObj,
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { id: true, username: true, fullName: true, avatarUrl: true, isVerified: true } },
      likes: { where: { userId: viewerId }, select: { id: true } },
      bookmarks: { where: { userId: viewerId }, select: { id: true } },
    }
  });

  const hasMore = posts.length > takeLimit;
  const page = hasMore ? posts.slice(0, -1) : posts;

  const formattedPosts = page.map(p => ({
    ...p,
    isLiked: p.likes.length > 0,
    isBookmarked: p.bookmarks.length > 0,
    likes: undefined,
    bookmarks: undefined
  }));

  return {
    posts: formattedPosts,
    nextCursor: hasMore ? page[page.length - 1].id : null,
    hasMore
  };
};

