import { Router } from 'express';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { loginBurstLimiter, loginLimiter, sensitiveLimiter } from '../../middlewares/rateLimiter.js';
import { authController } from '../../controllers/auth/auth.controller.js';
import { changePasswordSchema, loginSchema } from '../../validators/auth/auth.validator.js';

/** /api/auth — usable while a temporary password is still active. */
export const authRouter = Router();

authRouter.post('/login', loginBurstLimiter, loginLimiter, validate(loginSchema), authController.login);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', authenticate, authController.me);
authRouter.post('/change-password', sensitiveLimiter, authenticate, validate(changePasswordSchema), authController.changePassword);
authRouter.post('/sessions/revoke', authenticate, authController.revokeSessions);
