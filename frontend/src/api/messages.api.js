import api from './axiosInstance';

export const getConversations = () => api.get('/messages/conversations');
export const startDM = (userId) => api.post('/messages/conversations', { targetUserId: userId });
export const getMessages = (convId, { cursor } = {}) => api.get('/messages/' + convId, { params: { cursor, limit: 30 } });
export const sendMessage = (convId, data) => api.post('/messages/' + convId, data);
