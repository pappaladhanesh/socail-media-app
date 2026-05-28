import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as ctrl from './auth.controller.js';
import { protect } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { registerSchema, loginSchema, forgotSchema, resetSchema, resendVerificationSchema } from './auth.validators.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 10 });

router.post('/register',        authLimiter, validate(registerSchema), ctrl.register);
router.post('/login',           authLimiter, validate(loginSchema),    ctrl.login);
router.post('/logout',          protect,                               ctrl.logout);
router.post('/refresh-token',                                          ctrl.refresh);
router.post('/forgot-password', authLimiter, validate(forgotSchema),   ctrl.forgotPassword);
router.post('/reset-password/:token', validate(resetSchema),           ctrl.resetPassword);
router.get('/verify-email/:token',                                     ctrl.verifyEmail);
router.post('/resend-verification', authLimiter, validate(resendVerificationSchema), ctrl.resendVerification);
router.get('/me', protect,                                             ctrl.getMe);

export default router;
