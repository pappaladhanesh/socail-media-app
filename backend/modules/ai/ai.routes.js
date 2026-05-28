import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';

const router = Router();
// TODO: implement ai routes
// See full implementation in the phase guides above
router.get('/ping', protect, asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { module: 'ai' }, 'ai module ready'));
}));
export default router;
