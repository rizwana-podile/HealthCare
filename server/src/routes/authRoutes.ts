import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  getMe,
  getSessionsAndHistory,
  login,
  logout,
  logoutAll,
  refresh,
  register,
  resetPassword,
  revokeSession,
  updateMyProfile,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/apiResponse.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/authValidators.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(register));
router.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(login));
router.post('/refresh', validate({ body: refreshTokenSchema }), asyncHandler(refresh));
router.post('/logout', authenticate, asyncHandler(logout));
router.post('/logout-all', authenticate, asyncHandler(logoutAll));
router.get('/me', authenticate, asyncHandler(getMe));
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), asyncHandler(updateMyProfile));
router.post('/change-password', authenticate, validate({ body: changePasswordSchema }), asyncHandler(changePassword));
router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), asyncHandler(forgotPassword));
router.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), asyncHandler(resetPassword));
router.get('/sessions', authenticate, asyncHandler(getSessionsAndHistory));
router.delete('/sessions/:sessionId', authenticate, asyncHandler(revokeSession));

export default router;
