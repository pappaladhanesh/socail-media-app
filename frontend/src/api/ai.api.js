import api from './axiosInstance';
export const generateCaption   = (data) => api.post('/ai/caption', data);
export const suggestHashtags   = (data) => api.post('/ai/hashtags', data);
export const analyzePost       = (data) => api.post('/ai/analyze', data);
export const getRecommendations = ()    => api.get('/ai/recommendations');
