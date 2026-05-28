import api from './axiosInstance';

export const getComments   = (postId, { pageParam } = {}) =>
  api.get(`/comments/${postId}`, { params: { cursor: pageParam, limit: 20 } });

export const createComment = (postId, data) =>
  api.post(`/comments/${postId}`, data);

export const deleteComment = (commentId) =>
  api.delete(`/comments/${commentId}`);
