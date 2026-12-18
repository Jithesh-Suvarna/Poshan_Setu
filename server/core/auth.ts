import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { getDb } from '../db/schema.ts';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: 'admin' | 'worker' | 'parent';
  centre_id: number | null;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      centre_id: user.centre_id,
    },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload & {
      sub: number | string;
      email: string;
      full_name: string;
      role: 'admin' | 'worker' | 'parent';
      centre_id: number | null;
    };
    return {
      id: Number(payload.sub),
      email: payload.email,
      full_name: payload.full_name,
      role: payload.role,
      centre_id: payload.centre_id ?? null,
    };
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
    return;
  }

  const db = getDb();
  const dbUser = db
    .prepare('SELECT id, email, full_name, role, centre_id, is_active FROM users WHERE id = ?')
    .get(decoded.id) as
    | { id: number; email: string; full_name: string; role: 'admin' | 'worker' | 'parent'; centre_id: number | null; is_active: number }
    | undefined;

  if (!dbUser || !dbUser.is_active) {
    res.status(401).json({ error: 'User account is inactive or no longer exists.' });
    return;
  }

  req.user = {
    id: dbUser.id,
    email: dbUser.email,
    full_name: dbUser.full_name,
    role: dbUser.role,
    centre_id: dbUser.centre_id,
  };
  next();
}

export function requireRole(...roles: Array<'admin' | 'worker' | 'parent'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function canAccessChild(user: AuthUser, childId: number): boolean {
  if (user.role === 'admin' || user.role === 'worker') {
    return true;
  }
  const db = getDb();
  const link = db
    .prepare('SELECT id FROM parent_child_links WHERE parent_user_id = ? AND child_id = ?')
    .get(user.id, childId);
  return Boolean(link);
}

export function recordAudit(
  user: AuthUser | null,
  action: string,
  entityType: string,
  entityId: string | number = '',
  details = ''
) {
  const db = getDb();
  db.prepare(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(user?.id ?? null, user?.role ?? 'public', action, entityType, String(entityId), details);
}
