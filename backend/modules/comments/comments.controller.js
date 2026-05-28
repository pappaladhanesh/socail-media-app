import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse }  from '../../utils/ApiResponse.js';
import * as svc        from './comments.service.js';

export const getComments = asyncHandler(async (req, res) => {
  const { postId }        = req.params;
  const { cursor, limit } = req.query;
  const result = await svc.getComments(postId, { cursor, limit });
  res.json(new ApiResponse(200, result));
});

export const createComment = asyncHandler(async (req, res) => {
  const { postId }          = req.params;
  const { content, parentId } = req.body;
  if (!content?.trim()) {
    return res.status(400).json(new ApiResponse(400, null, 'Comment content is required'));
  }
  const comment = await svc.createComment(req.user.id, postId, { content, parentId });
  res.status(201).json(new ApiResponse(201, { comment }, 'Comment created'));
});

export const deleteComment = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  await svc.deleteComment(commentId, req.user.id);
  res.json(new ApiResponse(200, null, 'Comment deleted'));
});
