import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';
import { csrfOriginCheck } from '../middleware/csrfOriginCheck';
import {
  createAuthRateLimiter,
  createRefreshRateLimiter,
} from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.validator';

export function createAuthRouter(): Router {
  const authRouter = Router();
  const authRateLimiter = createAuthRateLimiter();
  const refreshRateLimiter = createRefreshRateLimiter();

  authRouter.post(
    '/register',
    authRateLimiter,
    validateBody(registerSchema),
    authController.register,
  );

  authRouter.post(
    '/login',
    authRateLimiter,
    validateBody(loginSchema),
    authController.login,
  );

  authRouter.post(
    '/refresh',
    refreshRateLimiter,
    csrfOriginCheck,
    authController.refresh,
  );

  authRouter.post('/logout', csrfOriginCheck, authController.logout);

  authRouter.post(
    '/logout-all',
    authenticate,
    csrfOriginCheck,
    authController.logoutAll,
  );

  authRouter.get('/me', authenticate, authController.getMe);

  authRouter.patch(
    '/me',
    authenticate,
    validateBody(updateProfileSchema),
    authController.updateMe,
  );

  return authRouter;
}
