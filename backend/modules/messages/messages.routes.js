import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as messagesController from './messages.controller.js';
import multer from 'multer';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const router = Router();

router.use(protect); // All routes require auth

router.get('/conversations', asyncHandler(messagesController.getConversations));
router.post('/conversations', asyncHandler(messagesController.createConversation));
router.get('/:conversationId', asyncHandler(messagesController.getMessages));
router.post('/:conversationId', upload.single('image'), asyncHandler(messagesController.sendMessage));

export default router;
