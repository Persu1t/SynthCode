import type { Request, Response, NextFunction } from 'express';
import { ExpressMiddlewareInterface, Middleware, UnauthorizedError } from 'routing-controllers';
import { injectable } from 'inversify';
// Added by AI: Replaced utils/crypto import with jsonwebtoken and getJwtSecret
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { getJwtSecret } from '../../../config/index.js';

export interface AuthenticatedRequest extends Request {
  authUser?: { id: string; email: string; role: string };
}

@Middleware({ type: 'before' })
@injectable()
export class AuthMiddleware implements ExpressMiddlewareInterface {
  use(request: AuthenticatedRequest, _response: Response, next: NextFunction): void {
    try {
      const authorization = request.headers.authorization;
      if (!authorization?.startsWith('Bearer ')) throw new Error('Missing bearer token');
      // Added by AI: Verify bearer JWT directly using jsonwebtoken (HS256)
      const decoded = jwt.verify(authorization.slice(7), getJwtSecret(), {
        algorithms: ['HS256'],
      }) as JwtPayload & { email?: string; role?: string; type?: string };
      if (
        typeof decoded === 'string' ||
        decoded.type !== 'access' ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        typeof decoded.role !== 'string'
      ) {
        throw new Error('Access token required');
      }
      request.authUser = { id: decoded.sub, email: decoded.email, role: decoded.role };
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired access token'));
    }
  }
}
