import api from './axiosInstance';

export const getNotifications = ({ cursor } = {}) => api.get('/notifications', { params: { cursor, limit: 20 } });
export const getUnreadCount   = () => api.get('/notifications/unread-count');
export const markAllRead      = () => api.post('/notifications/mark-read');
export const markRead         = (id) => api.post('/notifications/mark-read', { notificationId: id });
