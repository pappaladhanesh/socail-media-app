import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { ApiError } from '../../utils/ApiError.js';
import * as aiService from './ai.service.js';

export const generateCaption = asyncHandler(async (req, res) => { const r = await aiService.generateCaption(req.user.id, req.body); res.json(new ApiResponse(200, r)); });
export const suggestHashtags = asyncHandler(async (req, res) => { const r = await aiService.suggestHashtags(req.user.id, req.body); res.json(new ApiResponse(200, r)); });
export const analyzePost     = asyncHandler(async (req, res) => { if (!req.body.content?.trim()) throw new ApiError(400, 'Content required'); const r = await aiService.analyzePost(req.body.content); res.json(new ApiResponse(200, r)); });
