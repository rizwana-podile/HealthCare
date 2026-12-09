import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../constants/roles.js';
import { User } from '../models/User.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/jwt.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  sessionId: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : (req.cookies?.accessToken as string | undefined);

    if (!token) {
      return next(new UnauthorizedError('Missing authentication token'));
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('+sessions');
    if (!user || !user.isActive) {
      return next(new UnauthorizedError('Account is inactive or no longer exists'));
    }

    const activeSession = user.sessions.find(
      (s) => s.sessionId === payload.sessionId && s.expiresAt > new Date(),
    );
    if (!activeSession) {
      return next(new UnauthorizedError('Session has expired or been revoked'));
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      sessionId: payload.sessionId,
    };

    return next();
  } catch {
    return next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  return authenticate(req, _res, next);
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(`Role '${req.user.role}' is not authorized to access this resource`),
      );
    }
    return next();
  };
}
