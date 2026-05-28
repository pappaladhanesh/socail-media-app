import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSocketStore, usePresenceStore, useChatUnreadStore } from '../store/socketStore';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

export const useSocketEvents = () => {
  const socket = useSocketStore((s) => s.socket);
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const setOnlineUsers = usePresenceStore((s) => s.setOnlineUsers);
  const incrementChatUnread = useChatUnreadStore((s) => s.increment);

  useEffect(() => {
    if (!socket || !user) return;

    // Chat: New Message (Received from another user via socket)
    const handleReceiveMessage = (msg) => {
      console.log('[Socket] receive-message:', msg);
      const { conversationId } = msg;

      // ── 1. Append to the messages infinite-query cache ──────────────
      // Cache shape: axios response → .data.data.messages (two .data levels)
      queryClient.setQueryData(['messages', conversationId], (old) => {
        if (!old) return old;

        // Deduplicate: skip if this message id already exists
        const firstPageMsgs = old.pages[0]?.data?.data?.messages ?? [];
        if (firstPageMsgs.some((m) => m.id === msg.id)) return old;

        return {
          ...old,
          pages: old.pages.map((page, i) => {
            if (i !== 0) return page;
            return {
              ...page,
              data: {
                ...page.data,
                data: {
                  ...page.data.data,
                  messages: [msg, ...firstPageMsgs],
                },
              },
            };
          }),
        };
      });

      // Increment global badge + toast — only for messages from others
      if (msg.senderId !== user.id) {
        incrementChatUnread();
        const senderName = msg.sender?.fullName || msg.sender?.username || 'Someone';
        toast(`💬 New message from ${senderName}`, { id: `msg-${msg.id}` });
      }

      // ── 2. Update conversations list (last message + unread count) ──
      // Cache shape: axios response → .data.data.conversations
      queryClient.setQueryData(['conversations'], (old) => {
        if (!old) return old;
        const convos = old?.data?.data?.conversations ?? [];
        const index = convos.findIndex((c) => c.id === conversationId);

        let newConvos = [...convos];
        if (index > -1) {
          const convo = { ...newConvos[index] };
          convo.lastMessage = msg;
          convo.updatedAt = msg.createdAt;
          // Only increment unread for messages from the other person
          if (msg.senderId !== user.id) {
            convo.unreadCount = (convo.unreadCount || 0) + 1;
          }
          newConvos.splice(index, 1);
          newConvos.unshift(convo);
        } else {
          // New conversation we don't have yet — let React Query refetch
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }

        return {
          ...old,
          data: {
            ...old.data,
            data: {
              ...old.data.data,
              conversations: newConvos,
            },
          },
        };
      });
    };

    // Chat: Message Sent (acknowledgement — reuse same handler)
    const handleMessageSent = (msg) => {
      handleReceiveMessage(msg);
    };

    // Chat: Message Seen (emitted by recipient's mark_seen socket event)
    const handleMessagesSeen = ({ conversationId, seenBy }) => {
      queryClient.setQueryData(['messages', conversationId], (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: {
              ...page.data,
              data: {
                ...page.data.data,
                messages: (page.data?.data?.messages ?? []).map(m =>
                  m.senderId !== seenBy ? { ...m, isSeen: true } : m
                ),
              },
            },
          })),
        };
      });
    };

    // Chat: Message Delivered (emitted to sender when recipient receives message)
    const handleMessageDelivered = ({ messageId, conversationId, deliveredAt }) => {
      queryClient.setQueryData(['messages', conversationId], (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: {
              ...page.data,
              data: {
                ...page.data.data,
                messages: (page.data?.data?.messages ?? []).map(m =>
                  m.id === messageId ? { ...m, deliveredAt } : m
                ),
              },
            },
          })),
        };
      });
    };

    // Notifications: New Notification
    const handleNewNotification = (notification) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });

      let message = 'You have a new notification';
      const actorName = notification.actor?.fullName || notification.actor?.username || 'Someone';

      if (notification.type === 'LIKE') message = `${actorName} liked your post`;
      if (notification.type === 'COMMENT') message = `${actorName} commented on your post`;
      if (notification.type === 'FOLLOW') message = `${actorName} started following you`;
      if (notification.type === 'REPOST') message = `${actorName} reposted your post`;
      if (notification.type === 'MENTION') message = `${actorName} mentioned you`;
      
      toast(message, { icon: '🔔' });
    };

    // Presence: Online Users List
    const handleOnlineUsers = (userIds) => {
      console.log('[Presence] online-users received:', userIds);
      setOnlineUsers(userIds);
    };

    socket.on('receive-message', handleReceiveMessage);
    socket.on('message-sent', handleMessageSent);
    socket.on('messages_seen', handleMessagesSeen);
    socket.on('message-delivered', handleMessageDelivered);
    socket.on('new_notification', handleNewNotification);
    socket.on('online-users', handleOnlineUsers);

    return () => {
      socket.off('receive-message', handleReceiveMessage);
      socket.off('message-sent', handleMessageSent);
      socket.off('messages_seen', handleMessagesSeen);
      socket.off('message-delivered', handleMessageDelivered);
      socket.off('new_notification', handleNewNotification);
      socket.off('online-users', handleOnlineUsers);
    };
  }, [socket, user, queryClient, setOnlineUsers]);
};
