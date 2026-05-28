import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from './prisma.js';
import { logger } from '../utils/logger.js';

export const connectedUsers = new Map();
export let io;

export const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL, credentials: true },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.split(' ')[1];
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, username: true, avatarUrl: true, fullName: true }
      });
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch { next(new Error('Invalid token')); }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);
    
    connectedUsers.set(userId, socket.id);
    
    console.log('Socket connected:', socket.id, socket.user.username);
    
    // Broadcast online users
    io.emit('online-users', [...connectedUsers.keys()]);

    socket.on('join_conversation', async ({ conversationId }) => {
      const member = await prisma.conversationMember.findUnique({
        where: {
          conversationId_userId: { conversationId, userId }
        }
      });
      if (member) socket.join(`conv:${conversationId}`);
    });

    socket.on('leave_conversation', ({ conversationId }) => {
      socket.leave(`conv:${conversationId}`);
    });

    // Removed socket.on('send-message') because we are strictly using the API for this

    socket.on('typing_start', ({ conversationId }) => {
      socket.to(`conv:${conversationId}`).emit('typing_status', {
        userId, username: socket.user.username, isTyping: true,
      });
    });

    socket.on('typing_stop', ({ conversationId }) => {
      socket.to(`conv:${conversationId}`).emit('typing_status', {
        userId, username: socket.user.username, isTyping: false,
      });
    });

    socket.on('mark_seen', async ({ conversationId }) => {
      const seenAt = new Date();

      // Bulk-update all unread messages from others in this conversation
      await prisma.message.updateMany({
        where: {
          conversationId,
          senderId: { not: userId },
          isSeen:   false,
        },
        data: { isSeen: true, seenAt },
      });

      // Emit directly to the other members' user rooms so they get the
      // event even if they've navigated away from the conversation panel.
      const otherMembers = await prisma.conversationMember.findMany({
        where: { conversationId, userId: { not: userId } },
        select: { userId: true },
      });

      const payload = {
        conversationId,
        seenBy: userId,
        seenAt: seenAt.toISOString(),
      };

      otherMembers.forEach(({ userId: memberId }) => {
        io.to(`user:${memberId}`).emit('messages_seen', payload);
      });

      console.log(`[Seen] ${socket.user.username} read conversation ${conversationId}`);
    });

    socket.on('disconnect', () => {
      connectedUsers.delete(userId);
      console.log('Socket disconnected:', socket.id, socket.user.username);
      io.emit('online-users', [...connectedUsers.keys()]);
    });
  });

  return io;
};

// Kept for backward compatibility if needed elsewhere, though online-users replaces it
const updatePresence = async (userId, isOnline) => {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { lastSeen: new Date() }
    });
    const followers = await prisma.follow.findMany({
      where: { followingId: userId },
      select: { followerId: true }
    });
    
    const sharedMembers = await prisma.conversationMember.findMany({
      where: {
        conversation: { members: { some: { userId } } },
        userId: { not: userId }
      },
      select: { userId: true }
    });

    const notifyIds = new Set([
      ...followers.map(f => f.followerId),
      ...sharedMembers.map(m => m.userId)
    ]);

    notifyIds.forEach((id) => {
      io.to(`user:${id}`).emit('presence_update', {
        userId, isOnline, lastSeen: new Date().toISOString(),
      });
    });
  } catch (err) { logger.error('updatePresence error:', err); }
};

export const emitNotification = (recipientId, notification) => {
  if (io) io.to(`user:${recipientId}`).emit('new_notification', notification);
};

export const isUserOnline = (userId) => connectedUsers.has(userId);
