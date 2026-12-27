import type { NextFunction, Request, Response } from 'express';
import { UserModel } from '../models/User';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/tokens';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const payload = verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub).select('name email isActive');

    if (!user || !user.isActive) {
      throw new AppError('User account is unavailable.', 401, 'UNAUTHORIZED');
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
    };

    next();
  } catch (error) {
    next(error);
  }
}
