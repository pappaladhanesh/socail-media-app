import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as postController from './posts.controller.js';
import multer from 'multer';

// Use memory storage for Cloudinary upload
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit

const router = Router();

// Test route
router.get('/ping', protect, asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { module: 'posts' }, 'posts module ready'));
}));

// Feed
router.get('/feed',      protect, postController.getFeed);
router.get('/trending',  protect, postController.getTrending);
router.get('/bookmarks', protect, postController.getSavedPosts);
router.get('/user/:username', protect, postController.getUserPosts);

// Post Lifecycle
router.post('/', protect, upload.array('files', 5), postController.createPost);
router.delete('/:id', protect, postController.deletePost);

// Interactions
router.post('/:id/like', protect, postController.toggleLike);
router.post('/:id/bookmark', protect, postController.toggleBookmark);

export default router;
