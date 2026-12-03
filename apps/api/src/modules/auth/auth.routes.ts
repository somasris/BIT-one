import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  logoutBodySchema,
  refreshTokenBodySchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  uuidParamSchema,
} from '@bitone/shared';
import { csrfOriginCheck } from '../../middleware/csrf-origin.js';
import { createAuthRateLimiter } from '../../middleware/rate-limit.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { authController } from './auth.controller.js';

export const authRouter: Router = Router();

const registerLimiter = createAuthRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const loginLimiter = createAuthRateLimiter({ windowMs: 15 * 60 * 1000, max: 15 });
const forgotPasswordLimiter = createAuthRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
const resetPasswordLimiter = createAuthRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const refreshLimiter = createAuthRateLimiter({ windowMs: 5 * 60 * 1000, max: 30 });

authRouter.use(csrfOriginCheck);

authRouter.post(
  '/register',
  registerLimiter,
  validateRequest({ body: registerSchema }),
  authController.register,
);

authRouter.post(
  '/login',
  loginLimiter,
  validateRequest({ body: loginSchema }),
  authController.login,
);

authRouter.post(
  '/refresh',
  refreshLimiter,
  validateRequest({ body: refreshTokenBodySchema }),
  authController.refresh,
);

authRouter.post('/logout', validateRequest({ body: logoutBodySchema }), authController.logout);

authRouter.post('/logout-all', requireAuth, authController.logoutAll);

authRouter.get('/me', requireAuth, authController.getMe);

authRouter.patch(
  '/me',
  requireAuth,
  validateRequest({ body: updateProfileSchema }),
  authController.updateMe,
);

authRouter.post(
  '/change-password',
  requireAuth,
  validateRequest({ body: changePasswordSchema }),
  authController.changePassword,
);

authRouter.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  authController.forgotPassword,
);

authRouter.post(
  '/reset-password',
  resetPasswordLimiter,
  validateRequest({ body: resetPasswordSchema }),
  authController.resetPassword,
);

authRouter.get('/sessions', requireAuth, authController.listSessions);

authRouter.delete(
  '/sessions/:id',
  requireAuth,
  validateRequest({ params: uuidParamSchema }),
  authController.revokeSession,
);
