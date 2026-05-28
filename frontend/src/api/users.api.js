import api from './axiosInstance';
export const getProfile    = (id)   => api.get('/users/' + id);
export const updateProfile = (data) => api.patch('/users/me', data);
export const updateAvatar  = (formData) => api.patch('/users/me/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const toggleFollow  = (id)   => api.post('/users/' + id + '/follow');
export const getFollowers  = (id)   => api.get('/users/' + id + '/followers');
export const getFollowing  = (id)   => api.get('/users/' + id + '/following');
export const getSuggested  = ()     => api.get('/users/suggested');
export const searchUsers   = (q)    => api.get('/users/search', { params: { q } });
