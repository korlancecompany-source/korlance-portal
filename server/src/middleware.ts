import { NextFunction, Request, Response } from 'express';
import { PortalTokenPayload, StaffTokenPayload, StudentInviteTokenPayload, verifyToken } from './security.js';

export interface AuthenticatedRequest extends Request {
  auth?: PortalTokenPayload;
}

export function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  req.auth = payload;
  next();
}

export function requireStaff(roles: ('admin' | 'hr')[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const auth = req.auth;
    if (!auth || auth.tokenType !== 'staff') {
      res.status(403).json({ error: 'Staff access required (Admin / HR only)' });
      return;
    }
    const staffAuth = auth as StaffTokenPayload;
    if (!roles.includes(staffAuth.role)) {
      res.status(403).json({ error: `Role '${staffAuth.role}' is not authorized for this action` });
      return;
    }
    next();
  };
}

export function isStudentAuth(auth?: PortalTokenPayload): auth is StudentInviteTokenPayload {
  return Boolean(auth && auth.tokenType === 'student_invite');
}
