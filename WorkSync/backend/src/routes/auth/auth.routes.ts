import { Router } from 'express';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { loginLimiter } from '../../middlewares/rateLimiter.js';
import { authController } from '../../controllers/auth/auth.controller.js';
import { loginSchema } from '../../validators/auth/auth.validator.js';

/** /api/auth */
export const authRouter = Router();

authRouter.post('/login', loginLimiter, validate(loginSchema), authController.login);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', authenticate, authController.me);
