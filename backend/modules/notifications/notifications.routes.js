import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as notificationsController from './notifications.controller.js';

const router = Router();

router.use(protect);

router.get('/', asyncHandler(notificationsController.getNotifications));
router.get('/unread-count', asyncHandler(notificationsController.getUnreadCount));
router.post('/mark-read', asyncHandler(notificationsController.markAsRead));

export default router;
