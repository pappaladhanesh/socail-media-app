import prisma from '../../config/prisma.js';

export const getNotifications = async (req, res) => {
  const userId = req.user.id;
  const cursor = req.query.cursor;
  const limit = parseInt(req.query.limit) || 20;

  const notifications = await prisma.notification.findMany({
    where: { recipientId: userId },
    take: limit + 1,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      actor: {
        select: { id: true, username: true, avatarUrl: true, fullName: true }
      }
    }
  });

  let nextCursor = null;
  if (notifications.length > limit) {
    const nextItem = notifications.pop();
    nextCursor = nextItem.id;
  }

  res.json({
    status: 'success',
    data: {
      notifications,
      nextCursor,
      hasMore: nextCursor !== null
    }
  });
};

export const getUnreadCount = async (req, res) => {
  const userId = req.user.id;
  const count = await prisma.notification.count({
    where: { recipientId: userId, isRead: false }
  });

  res.json({
    status: 'success',
    data: { count }
  });
};

export const markAsRead = async (req, res) => {
  const userId = req.user.id;
  const { notificationId } = req.body;

  if (notificationId) {
    await prisma.notification.updateMany({
      where: { id: notificationId, recipientId: userId },
      data: { isRead: true }
    });
  } else {
    // Mark all as read
    await prisma.notification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: { isRead: true }
    });
  }

  res.json({ status: 'success', data: null });
};
