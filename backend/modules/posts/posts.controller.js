import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as postService from './posts.service.js';

export const getSavedPosts = asyncHandler(async (req, res) => { const r = await postService.getSavedPosts(req.user.id, req.query); res.json(new ApiResponse(200, r)); });
export const createPost = asyncHandler(async (req, res) => {
  let { content, hashtags } = req.body;
  if (!content) content = '';
  if (!hashtags) { const m = content.match(/#[\w]+/g) || []; hashtags = m.map(h => h.slice(1).toLowerCase()); }
  if (typeof hashtags === 'string') hashtags = JSON.parse(hashtags);
  const post = await postService.createPost(req.user.id, { content, hashtags }, req.files || []);
  res.status(201).json(new ApiResponse(201, { post }, 'Post created'));
});
export const getFeed         = asyncHandler(async (req, res) => { const r = await postService.getFeed(req.user.id, req.query); res.json(new ApiResponse(200, r)); });
export const getTrending     = asyncHandler(async (req, res) => { const posts = await postService.getTrendingPosts(req.user.id); res.json(new ApiResponse(200, { posts })); });
export const deletePost      = asyncHandler(async (req, res) => { await postService.deletePost(req.params.id, req.user.id); res.json(new ApiResponse(200, null, 'Post deleted')); });
export const toggleLike      = asyncHandler(async (req, res) => { const r = await postService.toggleLike(req.user.id, req.params.id); res.json(new ApiResponse(200, r)); });
export const toggleBookmark  = asyncHandler(async (req, res) => { const r = await postService.toggleBookmark(req.user.id, req.params.id); res.json(new ApiResponse(200, r)); });
export const getUserPosts = asyncHandler(async (req, res) => { const r = await postService.getUserPosts(req.params.username, req.user.id, req.query); res.json(new ApiResponse(200, r)); });
