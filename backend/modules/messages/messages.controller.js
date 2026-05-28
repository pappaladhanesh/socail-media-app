import prisma from '../../config/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { io, isUserOnline, connectedUsers } from '../../config/socket.js';
import { uploadBuffer } from '../../config/cloudinary.js';

export const getConversations = async (req, res) => {
  const userId = req.user.id;

  // Find all conversations where the user is a member
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    select: { conversationId: true },
  });

  const conversationIds = memberships.map(m => m.conversationId);

  // Fetch the actual conversations with their members and the latest message
  const conversations = await prisma.conversation.findMany({
    where: { id: { in: conversationIds } },
    include: {
      members: {
        where: { userId: { not: userId } }, // Only get the OTHER members
        include: {
          user: {
            select: { id: true, username: true, fullName: true, avatarUrl: true, lastSeen: true }
          }
        }
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1, // Only get the latest message
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  // Also fetch unread count per conversation
  const unreadCounts = await prisma.message.groupBy({
    by: ['conversationId'],
    where: {
      conversationId: { in: conversationIds },
      senderId: { not: userId },
      isSeen: false,
    },
    _count: { id: true },
  });

  const unreadMap = unreadCounts.reduce((acc, curr) => {
    acc[curr.conversationId] = curr._count.id;
    return acc;
  }, {});

  const formatted = conversations.map(conv => {
    // For 1-on-1, the conversation "name" and "avatar" is the other user's
    const otherUser = conv.members[0]?.user;
    const isGroup = conv.isGroup;

    return {
      id: conv.id,
      isGroup,
      name: isGroup ? conv.name : otherUser?.fullName,
      username: isGroup ? null : otherUser?.username,
      avatarUrl: isGroup ? conv.avatarUrl : otherUser?.avatarUrl,
      lastSeen: isGroup ? null : otherUser?.lastSeen,
      isOnline: isGroup ? false : (otherUser ? isUserOnline(otherUser.id) : false),
      otherUserId: isGroup ? null : otherUser?.id,
      lastMessage: conv.messages[0] || null,
      unreadCount: unreadMap[conv.id] || 0,
      updatedAt: conv.updatedAt,
    };
  });

  res.json({
    status: 'success',
    data: { conversations: formatted }
  });
};

export const getMessages = async (req, res) => {
  const { conversationId } = req.params;
  const userId = req.user.id;
  const cursor = req.query.cursor;
  const limit = parseInt(req.query.limit) || 50;

  // Verify membership
  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } }
  });

  if (!member) {
    throw new ApiError(403, 'Not a member of this conversation');
  }

  const messages = await prisma.message.findMany({
    where: { conversationId },
    take: limit + 1,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      sender: {
        select: { id: true, username: true, avatarUrl: true, fullName: true }
      }
    }
  });

  let nextCursor = null;
  if (messages.length > limit) {
    const nextItem = messages.pop();
    nextCursor = nextItem.id;
  }

  res.json({
    status: 'success',
    data: { 
      messages, // Sent in descending order for infinite query merging
      nextCursor,
      hasMore: nextCursor !== null
    }
  });
};

export const createConversation = async (req, res) => {
  const { targetUserId } = req.body;
  const userId = req.user.id;

  if (userId === targetUserId) {
    throw new ApiError(400, 'Cannot create conversation with yourself');
  }

  // Check if a 1-on-1 conversation already exists
  const existingConversations = await prisma.conversation.findMany({
    where: {
      isGroup: false,
      members: {
        some: { userId },
      }
    },
    include: {
      members: true
    }
  });

  let conversation = existingConversations.find(c => 
    c.members.some(m => m.userId === targetUserId)
  );

  if (!conversation) {
    // Create new
    conversation = await prisma.conversation.create({
      data: {
        isGroup: false,
        members: {
          create: [
            { userId },
            { userId: targetUserId }
          ]
        }
      }
    });
  }

  res.json({
    status: 'success',
    data: { conversationId: conversation.id }
  });
};

export const sendMessage = async (req, res) => {
  const { conversationId } = req.params;
  const { content } = req.body;
  const userId = req.user.id;
  const file = req.file;

  console.log('--- DEBUG sendMessage ---');
  console.log('req.body:', req.body);
  console.log('req.file:', req.file ? `File present: ${req.file.originalname} (${req.file.size} bytes)` : 'No file');

  if (!content?.trim() && !file) {
    throw new ApiError(400, 'Message content or image is required');
  }

  // Verify membership
  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } }
  });

  if (!member) {
    throw new ApiError(403, 'Not a member of this conversation');
  }

  // Process image upload if present
  let mediaUrl = null;
  let mediaType = null;
  
  if (file) {
    try {
      console.log('Uploading to Cloudinary...');
      const isVideo = file.mimetype.startsWith('video/');
      const uploaded = await uploadBuffer(file.buffer, {
        folder: `nexus/messages/${conversationId}`,
        resource_type: isVideo ? 'video' : 'image',
      });
      console.log('Cloudinary upload success:', uploaded.secure_url);
      mediaUrl = uploaded.secure_url;
      mediaType = isVideo ? 'VIDEO' : 'IMAGE';
    } catch (uploadError) {
      console.error('Cloudinary upload failed:', uploadError);
      throw new ApiError(500, 'Failed to upload media');
    }
  }

  console.log('Creating message in database...');
  // Create message and update conversation updatedAt in a transaction
  let [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        content: content?.trim() || null,
        mediaUrl,
        mediaType,
      },
      include: {
        sender: {
          select: { id: true, username: true, avatarUrl: true, fullName: true }
        }
      }
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date()      }
    })
  ]);

  console.log('Message created:', message.id);

  // ── Realtime delivery ────────────────────────────────────────────────
  const members = await prisma.conversationMember.findMany({
    where: { conversationId }
  });
  const recipient = members.find(m => m.userId !== userId);

  if (recipient) {
    const recipientSocket = connectedUsers.get(recipient.userId);
    if (recipientSocket) {
      // Recipient is online → mark delivered immediately
      const deliveredAt = new Date();
      await prisma.message.update({
        where: { id: message.id },
        data:  { deliveredAt }
      });
      message = { ...message, deliveredAt };

      // Push message to recipient
      io.to(recipientSocket).emit('receive-message', message);

      // Notify sender of delivery
      const senderSocket = connectedUsers.get(userId);
      if (senderSocket) {
        io.to(senderSocket).emit('message-delivered', {
          messageId:      message.id,
          conversationId,
          deliveredAt,
        });
      }
    }
  }

  res.json({
    status: 'success',
    data: { message }
  });
};
