import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as userController from './users.controller.js';
import multer from 'multer';

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

router.get('/ping', protect, asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { module: 'users' }, 'users module ready'));
}));

// ── Static / non-param routes first ─────────────────────────
router.get('/search',    protect, userController.searchUsers);
router.get('/suggested', protect, userController.getSuggested);
router.patch('/me',      protect, userController.updateProfile);
router.patch('/me/avatar', protect, upload.single('avatar'), userController.updateAvatar);

// ── Param routes ─────────────────────────────────────────────
// Sub-resource routes MUST come before the bare /:id catch-all
router.get('/:id/followers', protect, userController.getFollowers);
router.get('/:id/following', protect, userController.getFollowing);
router.post('/:id/follow',   protect, userController.toggleFollow);

// Bare profile fetch — last so it doesn't shadow the above
router.get('/:id', protect, userController.getProfile);

export default router;
