import { Router } from 'express';
import { getDb } from '../db/schema.ts';
import {
  AuthedRequest,
  hashPassword,
  recordAudit,
  requireAuth,
  signToken,
  verifyPassword,
} from '../core/auth.ts';

const router = Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const user = db
    .prepare(
      'SELECT id, full_name, email, phone, password_hash, role, centre_id, is_active FROM users WHERE lower(email) = lower(?)'
    )
    .get(email.trim()) as
    | {
        id: number;
        full_name: string;
        email: string;
        phone: string | null;
        password_hash: string;
        role: 'admin' | 'worker' | 'parent';
        centre_id: number | null;
        is_active: number;
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.is_active) {
    res.status(403).json({ error: 'This account is currently deactivated. Contact an administrator.' });
    return;
  }

  const authUser = {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    centre_id: user.centre_id,
  };
  const token = signToken(authUser);
  recordAudit(authUser, 'LOGIN', 'user', user.id, 'User signed in');

  res.json({
    token,
    user: {
      ...authUser,
      phone: user.phone,
    },
  });
});

router.post('/register', (req, res) => {
  const { full_name, email, phone, password, child_code, relationship_type } = req.body ?? {};
  if (!full_name || !email || !password) {
    res.status(400).json({ error: 'Full name, email, and password are required.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(String(email).trim());
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const trimmedChildCode = child_code ? String(child_code).trim() : '';
  const normalizedPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
  let matchedChild:
    | { id: number; child_code: string; full_name: string; parent_phone: string; centre_id: number }
    | undefined;

  if (trimmedChildCode) {
    if (normalizedPhone.length < 10) {
      res.status(400).json({
        error: 'Enter the 10-digit parent mobile number registered with this Child Key.',
      });
      return;
    }

    matchedChild = db
      .prepare('SELECT id, child_code, full_name, parent_phone, centre_id FROM children WHERE upper(child_code) = upper(?) AND is_active = 1')
      .get(trimmedChildCode) as
      | { id: number; child_code: string; full_name: string; parent_phone: string; centre_id: number }
      | undefined;

    if (!matchedChild) {
      res.status(400).json({
        error: `No active child found with Child Key "${trimmedChildCode}". Please confirm the key with your Anganwadi worker.`,
      });
      return;
    }

    const registeredPhone = matchedChild.parent_phone.replace(/\D/g, '').slice(-10);
    if (registeredPhone !== normalizedPhone) {
      res.status(400).json({
        error: `The mobile number does not match the parent mobile registered for Child Key ${matchedChild.child_code}.`,
      });
      return;
    }
  }

  // Public self-registration creates Parent / Guardian accounts only (workers/admins are provisioned by Admin)
  const passwordHash = hashPassword(password);
  const assignedCentreId = matchedChild ? matchedChild.centre_id : null;
  const info = db
    .prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, role, centre_id)
       VALUES (?, ?, ?, ?, 'parent', ?)`
    )
    .run(
      String(full_name).trim(),
      String(email).trim().toLowerCase(),
      phone ? String(phone).trim() : null,
      passwordHash,
      assignedCentreId
    );

  const userId = Number(info.lastInsertRowid);
  let linkedChildCode: string | null = null;
  let linkedChildId: number | null = null;

  if (matchedChild) {
    db.prepare('INSERT OR IGNORE INTO parent_child_links (parent_user_id, child_id, relationship_type) VALUES (?, ?, ?)').run(
      userId,
      matchedChild.id,
      relationship_type ? String(relationship_type).trim() : 'Parent / Guardian'
    );
    linkedChildCode = matchedChild.child_code;
    linkedChildId = matchedChild.id;
  }

  const authUser = {
    id: userId,
    email: String(email).trim().toLowerCase(),
    full_name: String(full_name).trim(),
    role: 'parent' as const,
    centre_id: assignedCentreId,
  };
  const token = signToken(authUser);
  recordAudit(authUser, 'REGISTER', 'user', userId, linkedChildCode ? `Linked to ${linkedChildCode}` : 'Parent registered');

  res.status(201).json({
    token,
    user: {
      ...authUser,
      phone: phone ? String(phone).trim() : null,
    },
    linked_child_id: linkedChildId,
    linked_child_code: linkedChildCode,
  });
});

router.get('/me', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.centre_id, c.name as centre_name, c.code as centre_code
       FROM users u
       LEFT JOIN anganwadi_centres c ON c.id = u.centre_id
       WHERE u.id = ?`
    )
    .get(req.user!.id);
  res.json({ user });
});

router.post('/change-password', requireAuth, (req: AuthedRequest, res) => {
  const { current_password, new_password } = req.body ?? {};
  if (!current_password || !new_password || typeof new_password !== 'string' || new_password.length < 8) {
    res.status(400).json({ error: 'Current password and a new password (min 8 characters) are required.' });
    return;
  }

  const db = getDb();
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as
    | { password_hash: string }
    | undefined;
  if (!row || !verifyPassword(String(current_password), row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(new_password),
    req.user!.id
  );
  recordAudit(req.user!, 'CHANGE_PASSWORD', 'user', req.user!.id, 'Password updated');
  res.json({ message: 'Password updated successfully.' });
});

export default router;
