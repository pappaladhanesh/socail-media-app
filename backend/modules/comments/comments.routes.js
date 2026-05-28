import { Router }     from 'express';
import { protect }    from '../../middleware/auth.middleware.js';
import * as ctrl      from './comments.controller.js';

const router = Router();

// GET  /api/v1/comments/:postId          — list comments for a post
// POST /api/v1/comments/:postId          — create a comment (or reply)
// DELETE /api/v1/comments/:commentId     — delete own comment
router.get('/:postId',         protect, ctrl.getComments);
router.post('/:postId',        protect, ctrl.createComment);
router.delete('/:commentId',   protect, ctrl.deleteComment);

export default router;
