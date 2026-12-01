import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import type { DbUser } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUser;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  let decodedToken: DecodedIdToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
    return;
  }

  try {
    const dbUser = await getOrCreateUser({
      uid: decodedToken.uid,
      email: decodedToken.email,
      emailVerified: decodedToken.email_verified === true,
      name: typeof decodedToken.name === 'string' ? decodedToken.name : undefined,
      phone:
        typeof decodedToken.phone_number === 'string'
          ? decodedToken.phone_number
          : undefined,
      avatarUrl:
        typeof decodedToken.picture === 'string'
          ? decodedToken.picture
          : undefined,
    });

    req.user = decodedToken;
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error syncing authenticated user to SQL:', error);
    res.status(503).json({
      error: 'Database temporarily unavailable. Please try again in a moment.',
    });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    const dbUser = await getOrCreateUser({
      uid: decodedToken.uid,
      email: decodedToken.email,
      emailVerified: decodedToken.email_verified === true,
      name: typeof decodedToken.name === 'string' ? decodedToken.name : undefined,
      phone:
        typeof decodedToken.phone_number === 'string'
          ? decodedToken.phone_number
          : undefined,
      avatarUrl:
        typeof decodedToken.picture === 'string'
          ? decodedToken.picture
          : undefined,
    });
    req.dbUser = dbUser;
  } catch {
    // Public fallback continues without authenticated viewer context
  }
  next();
};

export const requireStaff = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const role = req.dbUser?.role;
  if (role !== 'admin' && role !== 'team') {
    res.status(403).json({ error: 'Forbidden: Staff authorization required.' });
    return;
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (req.dbUser?.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Verified administrator access required.' });
    return;
  }
  next();
};
