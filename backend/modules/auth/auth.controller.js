import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { setRefreshTokenCookie, clearRefreshTokenCookie } from '../../utils/generateToken.js';
import * as authService from './auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.registerUser(req.body);
  setRefreshTokenCookie(res, refreshToken);
  res.status(201).json(new ApiResponse(201, { user, accessToken }, 'Account created'));
});

export const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginUser(req.body);
  setRefreshTokenCookie(res, refreshToken);
  res.json(new ApiResponse(200, { user, accessToken }, 'Login successful'));
});

export const logout = asyncHandler(async (req, res) => {
  clearRefreshTokenCookie(res);
  res.json(new ApiResponse(200, null, 'Logged out'));
});

export const refresh = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken } = await authService.refreshAccessToken(req.cookies?.refreshToken);
  setRefreshTokenCookie(res, refreshToken);
  res.json(new ApiResponse(200, { accessToken }));
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  res.json(new ApiResponse(200, null, 'If that email exists, a reset link was sent'));
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.params.token, req.body.password);
  res.json(new ApiResponse(200, null, 'Password reset successful'));
});

export const verifyEmail = asyncHandler(async (req, res) => {
  await authService.verifyEmail(req.params.token);
  res.json(new ApiResponse(200, null, 'Email verified successfully'));
});

export const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerificationEmail(req.body.email);
  res.json(new ApiResponse(200, null, 'If that email exists, a new verification link was sent'));
});

export const getMe = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { user: req.user }));
});
