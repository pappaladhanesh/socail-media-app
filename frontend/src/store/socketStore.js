import { create } from 'zustand';
import { io } from 'socket.io-client';
import { useAuthStore } from './authStore';

export const useNotificationStore = create((set) => ({
  notifications: [], unreadCount: 0,
  addNotification: (n) => set((s) => ({ notifications: [n, ...s.notifications].slice(0,100), unreadCount: s.unreadCount+1 })),
  setNotifications: (ns) => set({ notifications: ns, unreadCount: ns.filter(n => !n.is_read).length }),
  markAllRead: () => set((s) => ({ notifications: s.notifications.map(n=>({...n,is_read:true})), unreadCount: 0 })),
}));

export const usePresenceStore = create((set) => ({
  onlineUsers: [],
  setOnlineUsers: (usersArray) => set({ onlineUsers: usersArray }),
}));

export const useChatUnreadStore = create((set) => ({
  totalUnread: 0,
  setTotal: (n) => set({ totalUnread: Math.max(0, n) }),
  increment: () => set((s) => ({ totalUnread: s.totalUnread + 1 })),
  /** Call with the unread count of the conversation being opened */
  clearFor: (count) => set((s) => ({ totalUnread: Math.max(0, s.totalUnread - count) })),
}));

export const useSocketStore = create((set, get) => ({
  socket: null,
  isConnected: false,

  connect: (token) => {
    const { socket } = get();
    if (socket?.connected) return;

    if (!token) return;

    // Build the socket URL from Vite env (usually backend is on port 5000 in dev)
    const SOCKET_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';

    const newSocket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
    });

    newSocket.on('connect', () => {
      console.log('Socket connected:', newSocket.id);
      set({ socket: newSocket, isConnected: true });
    });

    newSocket.on('disconnect', () => {
      set({ socket: null, isConnected: false });
    });

    newSocket.on('online-users', (usersArray) => {
      console.log('Online users array:', usersArray);
      usePresenceStore.getState().setOnlineUsers(usersArray);
    });

    set({ socket: newSocket });
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false });
    }
  },
}));
