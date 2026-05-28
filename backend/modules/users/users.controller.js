import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { ApiError } from '../../utils/ApiError.js';
import * as userService from './users.service.js';

export const getProfile    = asyncHandler(async (req, res) => {
  const p = await userService.getUserProfile(req.params.id, req.user.id);
  res.json(new ApiResponse(200, { profile: p }));
});

export const updateProfile = asyncHandler(async (req, res) => {
  const u = await userService.updateProfile(req.user.id, req.body);
  res.json(new ApiResponse(200, { user: u }, 'Profile updated'));
});

export const updateAvatar  = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No file uploaded');
  const r = await userService.updateAvatar(req.user.id, req.file.buffer);
  res.json(new ApiResponse(200, r, 'Avatar updated'));
});

export const toggleFollow  = asyncHandler(async (req, res) => {
  const r = await userService.toggleFollow(req.user.id, req.params.id);
  res.json(new ApiResponse(200, r));
});

export const getSuggested  = asyncHandler(async (req, res) => {
  const u = await userService.getSuggestedUsers(req.user.id);
  res.json(new ApiResponse(200, { users: u }));
});

export const searchUsers   = asyncHandler(async (req, res) => {
  const { q, limit, offset } = req.query;
  if (!q?.trim()) throw new ApiError(400, 'Search query required');
  const u = await userService.searchUsers(q.trim(), req.user.id, { limit, offset });
  res.json(new ApiResponse(200, { users: u }));
});

export const getFollowers  = asyncHandler(async (req, res) => {
  // req.params.id = userId (the target user whose followers we want)
  const users = await userService.getFollowers(req.params.id, req.user.id);
  res.json(new ApiResponse(200, { users }));
});

export const getFollowing  = asyncHandler(async (req, res) => {
  // req.params.id = userId (the target user whose following list we want)
  const users = await userService.getFollowing(req.params.id, req.user.id);
  res.json(new ApiResponse(200, { users }));
});
