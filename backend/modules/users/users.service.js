import prisma from '../../config/prisma.js';
import { uploadBuffer } from '../../config/cloudinary.js';
import { ApiError } from '../../utils/ApiError.js';
import { emitNotification } from '../../config/socket.js';

export const getUserProfile = async (username, viewerId) => {
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      fullName: true,
      bio: true,
      website: true,
      location: true,
      avatarUrl: true,
      coverUrl: true,
      isVerified: true,
      createdAt: true,
      _count: {
        select: {
          followers: true,
          following: true,
          posts: { where: { isDeleted: false } },
        },
      },
      followers: {
        where: { followerId: viewerId },
        select: { id: true },
      },
    },
  });

  if (!user) throw new ApiError(404, 'User not found');

  return {
    ...user,
    followersCount: user._count.followers,
    followingCount: user._count.following,
    postsCount: user._count.posts,
    isFollowing: user.followers.length > 0,
    _count: undefined,
    followers: undefined,
  };
};

export const updateProfile = async (userId, data) => {
  if (data.username) {
    const existing = await prisma.user.findUnique({ where: { username: data.username } });
    if (existing && existing.id !== userId) throw new ApiError(409, 'Username already taken');
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      fullName: data.fullName,
      bio: data.bio,
      username: data.username,
      website: data.website,
      location: data.location,
    },
    select: {
      id: true,
      username: true,
      fullName: true,
      bio: true,
      website: true,
      location: true,
      avatarUrl: true,
      coverUrl: true,
      isVerified: true,
    },
  });
  return user;
};

export const updateAvatar = async (userId, fileBuffer) => {
  const result = await uploadBuffer(fileBuffer, {
    folder: `nexus/avatars/${userId}`,
    public_id: 'avatar',
    overwrite: true,
    transformation: [
      { width: 400, height: 400, crop: 'fill', gravity: 'face' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
  });

  await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl: result.secure_url },
  });

  return { avatarUrl: result.secure_url };
};

export const toggleFollow = async (followerId, followingId) => {
  if (followerId === followingId) throw new ApiError(400, 'You cannot follow yourself');

  const target = await prisma.user.findUnique({ where: { id: followingId } });
  if (!target) throw new ApiError(404, 'User not found');

  const existing = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId, followingId } },
  });

  let action;
  if (existing) {
    await prisma.follow.delete({
      where: { followerId_followingId: { followerId, followingId } },
    });
    action = 'unfollowed';
  } else {
    await prisma.follow.create({
      data: { followerId, followingId },
    });
    action = 'followed';
    
    // Create and emit real-time notification
    const notification = await prisma.notification.create({
      data: {
        recipientId: followingId,
        actorId: followerId,
        type: 'FOLLOW'
      },
      include: {
        actor: { select: { id: true, username: true, avatarUrl: true, fullName: true } }
      }
    });
    emitNotification(followingId, notification);
  }

  const followersCount = await prisma.follow.count({
    where: { followingId },
  });

  return { action, followersCount };
};

export const getSuggestedUsers = async (userId, limit = 10) => {
  const take = parseInt(limit, 10) || 10;
  // Prisma doesn't directly support "NOT IN subquery" efficiently for large tables without queryRaw,
  // but we can use where -> none.
  const users = await prisma.user.findMany({
    where: {
      id: { not: userId },
      followers: { none: { followerId: userId } },
    },
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      isVerified: true,
    },
  });
  return users;
};

export const searchUsers = async (searchQuery, viewerId, { limit = 20, offset = 0 }) => {
  const take = parseInt(limit, 10) || 20;
  const skip = parseInt(offset, 10) || 0;

  const users = await prisma.user.findMany({
    where: {
      OR: [
        { username: { contains: searchQuery, mode: 'insensitive' } },
        { fullName: { contains: searchQuery, mode: 'insensitive' } },
      ],
    },
    orderBy: { isVerified: 'desc' },
    take,
    skip,
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      isVerified: true,
      followers: {
        where: { followerId: viewerId },
        select: { id: true },
      },
    },
  });

  return users.map((u) => ({
    ...u,
    isFollowing: u.followers.length > 0,
    followers: undefined,
  }));
};

// ─── Get followers of a user ──────────────────────────────────
export const getFollowers = async (userId, viewerId) => {
  const follows = await prisma.follow.findMany({
    where: { followingId: userId },
    orderBy: { createdAt: 'desc' },
    select: {
      follower: {
        select: {
          id: true,
          username: true,
          fullName: true,
          avatarUrl: true,
          isVerified: true,
          followers: {
            where: { followerId: viewerId },
            select: { id: true },
          },
        },
      },
    },
  });

  return follows.map((f) => ({
    ...f.follower,
    isFollowing: f.follower.followers.length > 0,
    followers: undefined,
  }));
};

// ─── Get users that a user follows ───────────────────────────
export const getFollowing = async (userId, viewerId) => {
  const follows = await prisma.follow.findMany({
    where: { followerId: userId },
    orderBy: { createdAt: 'desc' },
    select: {
      following: {
        select: {
          id: true,
          username: true,
          fullName: true,
          avatarUrl: true,
          isVerified: true,
          followers: {
            where: { followerId: viewerId },
            select: { id: true },
          },
        },
      },
    },
  });

  return follows.map((f) => ({
    ...f.following,
    isFollowing: f.following.followers.length > 0,
    followers: undefined,
  }));
};
