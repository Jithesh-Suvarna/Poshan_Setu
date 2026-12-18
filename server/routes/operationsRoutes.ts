import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import Database from 'better-sqlite3';
import { BACKUPS_DIR, DB_PATH, getDb, resetDbConnection } from '../db/schema.ts';
import {
  AuthedRequest,
  hashPassword,
  recordAudit,
  requireAuth,
  requireRole,
} from '../core/auth.ts';
import { calculateAgeMonths } from '../services/whoGrowth.ts';

const router = Router();
const uploadDb = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// Public overview & contact
router.get('/public/overview', (_req, res) => {
  const db = getDb();
  const centresCount = (db.prepare('SELECT COUNT(*) as cnt FROM anganwadi_centres WHERE is_active = 1').get() as { cnt: number }).cnt;
  const foodsCount = (db.prepare('SELECT COUNT(*) as cnt FROM food_items').get() as { cnt: number }).cnt;
  const recipesCount = (db.prepare('SELECT COUNT(*) as cnt FROM recipes WHERE is_public = 1').get() as { cnt: number }).cnt;
  res.json({
    centres_count: centresCount,
    foods_count: foodsCount,
    recipes_count: recipesCount,
    sourced_national_stats: [
      {
        label: 'Stunting (Children under 5)',
        value: '35.5%',
        source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare, Govt. of India',
      },
      {
        label: 'Underweight (Children under 5)',
        value: '32.1%',
        source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare, Govt. of India',
      },
      {
        label: 'Wasting (Children under 5)',
        value: '19.3%',
        source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare, Govt. of India',
      },
      {
        label: 'Minimum Acceptable Diet (6–23m)',
        value: '11.3%',
        source: 'NFHS-5 (2019–21), Infant & Young Child Feeding Indicators',
      },
    ],
  });
});

router.post('/public/contact', (req, res) => {
  const { name, email, role_or_affiliation, subject, message } = req.body ?? {};
  if (!name || !email || !subject || !message) {
    res.status(400).json({ error: 'Name, email, subject, and message are required.' });
    return;
  }
  const db = getDb();
  const info = db
    .prepare(
      'INSERT INTO contact_feedback (name, email, role_or_affiliation, subject, message) VALUES (?, ?, ?, ?, ?)'
    )
    .run(
      String(name).trim(),
      String(email).trim(),
      String(role_or_affiliation || '').trim(),
      String(subject).trim(),
      String(message).trim()
    );
  res.status(201).json({ id: info.lastInsertRowid, message: 'Thank you. Your feedback has been recorded.' });
});

router.get('/centres', requireAuth, (_req, res) => {
  const db = getDb();
  const centres = db
    .prepare(
      `SELECT ac.*,
        (SELECT COUNT(*) FROM children c WHERE c.centre_id = ac.id AND c.is_active = 1) as enrolled_children
       FROM anganwadi_centres ac
       WHERE ac.is_active = 1
       ORDER BY ac.name ASC`
    )
    .all();
  res.json({ centres });
});

// Dashboard summary driven strictly by live SQLite data
router.get('/dashboard/summary', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const todayIso = new Date().toISOString().slice(0, 10);

  if (user.role === 'parent') {
    const linkedChildren = db
      .prepare(
        `SELECT c.*, ac.name as centre_name
         FROM children c
         JOIN anganwadi_centres ac ON ac.id = c.centre_id
         JOIN parent_child_links pcl ON pcl.child_id = c.id
         WHERE pcl.parent_user_id = ? AND c.is_active = 1`
      )
      .all(user.id) as Array<Record<string, unknown>>;

    const childSummaries = linkedChildren.map((ch) => {
      const latestGrowth = db
        .prepare('SELECT * FROM growth_records WHERE child_id = ? ORDER BY measurement_date DESC, id DESC LIMIT 1')
        .get(Number(ch.id));
      const latestPlan = db
        .prepare('SELECT id, plan_title, total_calories_kcal, total_estimated_cost_inr, created_at FROM meal_plans WHERE child_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(Number(ch.id));
      const openFollowUps = (
        db
          .prepare("SELECT COUNT(*) as cnt FROM follow_ups WHERE child_id = ? AND status IN ('pending', 'scheduled')")
          .get(Number(ch.id)) as { cnt: number }
      ).cnt;
      return {
        ...ch,
        age_months: calculateAgeMonths(String(ch.date_of_birth), todayIso),
        latest_growth: latestGrowth || null,
        latest_meal_plan: latestPlan || null,
        open_follow_ups: openFollowUps,
      };
    });

    const unreadNotifications = (
      db.prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0').get(user.id) as {
        cnt: number;
      }
    ).cnt;

    res.json({
      role: 'parent',
      linked_children: childSummaries,
      unread_notifications: unreadNotifications,
    });
    return;
  }

  // Worker & Admin metrics
  const totalChildren = (db.prepare('SELECT COUNT(*) as cnt FROM children WHERE is_active = 1').get() as { cnt: number }).cnt;
  const childrenWithGrowth = (
    db
      .prepare(
        'SELECT COUNT(DISTINCT gr.child_id) as cnt FROM growth_records gr JOIN children c ON c.id = gr.child_id WHERE c.is_active = 1'
      )
      .get() as { cnt: number }
  ).cnt;
  const childrenRequiringFollowUp = (
    db
      .prepare(
        "SELECT COUNT(DISTINCT fu.child_id) as cnt FROM follow_ups fu JOIN children c ON c.id = fu.child_id WHERE c.is_active = 1 AND fu.status IN ('pending', 'scheduled')"
      )
      .get() as { cnt: number }
  ).cnt;
  const totalDistributions = (db.prepare('SELECT COUNT(*) as cnt FROM meal_distributions').get() as { cnt: number }).cnt;

  const recentMeasurements = db
    .prepare(
      `SELECT gr.*, c.full_name as child_name, c.child_code
       FROM growth_records gr
       JOIN children c ON c.id = gr.child_id
       WHERE c.is_active = 1
       ORDER BY gr.measurement_date DESC, gr.id DESC
       LIMIT 6`
    )
    .all();

  const recentActivities = db
    .prepare(
      `SELECT al.*, u.full_name as actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT 8`
    )
    .all();

  // Status distribution based on each child's latest growth record
  const allChildren = db.prepare('SELECT id, date_of_birth, centre_id FROM children WHERE is_active = 1').all() as Array<{
    id: number;
    date_of_birth: string;
    centre_id: number;
  }>;

  let withinRangeCount = 0;
  let flaggedCount = 0;
  let unscreenedCount = 0;
  const ageBuckets: Record<string, number> = {
    '6–11m': 0,
    '1–2y': 0,
    '2–4y': 0,
    '4–6y': 0,
  };

  for (const ch of allChildren) {
    const ageM = calculateAgeMonths(ch.date_of_birth, todayIso);
    if (ageM < 12) ageBuckets['6–11m']++;
    else if (ageM < 24) ageBuckets['1–2y']++;
    else if (ageM < 48) ageBuckets['2–4y']++;
    else ageBuckets['4–6y']++;

    const latest = db
      .prepare('SELECT requires_follow_up FROM growth_records WHERE child_id = ? ORDER BY measurement_date DESC, id DESC LIMIT 1')
      .get(ch.id) as { requires_follow_up: number } | undefined;
    if (!latest) unscreenedCount++;
    else if (latest.requires_follow_up) flaggedCount++;
    else withinRangeCount++;
  }

  const mealDistributionSummary = db
    .prepare(
      `SELECT meal_type, COUNT(*) as count
       FROM meal_distributions
       GROUP BY meal_type
       ORDER BY count DESC`
    )
    .all();

  const monthlyMeasurements = db
    .prepare(
      `SELECT substr(measurement_date, 1, 7) as month,
        COUNT(*) as measurements,
        SUM(CASE WHEN requires_follow_up = 1 THEN 1 ELSE 0 END) as flagged
       FROM growth_records
       GROUP BY substr(measurement_date, 1, 7)
       ORDER BY month ASC`
    )
    .all();

  const centreDistribution = db
    .prepare(
      `SELECT ac.name, COUNT(c.id) as children
       FROM anganwadi_centres ac
       LEFT JOIN children c ON c.centre_id = ac.id AND c.is_active = 1
       WHERE ac.is_active = 1
       GROUP BY ac.id`
    )
    .all();

  const followUpsList = db
    .prepare(
      `SELECT fu.*, c.full_name as child_name, c.child_code, ac.name as centre_name
       FROM follow_ups fu
       JOIN children c ON c.id = fu.child_id
       JOIN anganwadi_centres ac ON ac.id = c.centre_id
       WHERE c.is_active = 1 AND fu.status IN ('pending', 'scheduled')
       ORDER BY fu.due_date ASC`
    )
    .all();

  res.json({
    role: user.role,
    kpis: {
      total_children: totalChildren,
      children_with_growth: childrenWithGrowth,
      children_requiring_follow_up: childrenRequiringFollowUp,
      total_meal_distributions: totalDistributions,
    },
    charts: {
      screening_status: [
        { name: 'Within WHO Range', value: withinRangeCount },
        { name: 'Follow-Up Flagged', value: flaggedCount },
        { name: 'Pending Screening', value: unscreenedCount },
      ],
      age_groups: Object.entries(ageBuckets).map(([name, value]) => ({ name, value })),
      meal_distributions_by_type: mealDistributionSummary,
      monthly_measurements: monthlyMeasurements,
      centre_distribution: centreDistribution,
    },
    recent_measurements: recentMeasurements,
    recent_activities: recentActivities,
    open_follow_ups: followUpsList,
  });
});

// Meal Distribution Management
router.get('/distributions', requireAuth, requireRole('admin', 'worker'), (req, res) => {
  const db = getDb();
  const dateFilter = String(req.query.date || '').trim();
  const centreId = req.query.centre_id ? Number(req.query.centre_id) : null;
  const mealType = String(req.query.meal_type || '').trim();

  let sql = `
    SELECT md.*, c.full_name as child_name, c.child_code, ac.name as centre_name
    FROM meal_distributions md
    JOIN children c ON c.id = md.child_id
    JOIN anganwadi_centres ac ON ac.id = md.centre_id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];
  if (dateFilter) {
    sql += ' AND md.distribution_date = ?';
    params.push(dateFilter);
  }
  if (centreId) {
    sql += ' AND md.centre_id = ?';
    params.push(centreId);
  }
  if (mealType && mealType !== 'All') {
    sql += ' AND md.meal_type = ?';
    params.push(mealType);
  }
  sql += ' ORDER BY md.distribution_date DESC, md.id DESC LIMIT 200';

  const distributions = db.prepare(sql).all(...params);
  res.json({ distributions });
});

router.post('/distributions', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const { distribution_date, child_id, meal_type, menu_item, quantity_served, attendance_status, notes } = req.body ?? {};
  if (!distribution_date || !child_id || !meal_type || !menu_item || !quantity_served) {
    res.status(400).json({ error: 'Date, child, meal type, menu item, and quantity are required.' });
    return;
  }

  const db = getDb();
  const child = db.prepare('SELECT id, centre_id FROM children WHERE id = ? AND is_active = 1').get(Number(child_id)) as
    | { id: number; centre_id: number }
    | undefined;
  if (!child) {
    res.status(404).json({ error: 'Child not found.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO meal_distributions (distribution_date, centre_id, child_id, meal_type, menu_item, quantity_served, attendance_status, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(distribution_date),
      child.centre_id,
      child.id,
      meal_type,
      String(menu_item).trim(),
      String(quantity_served).trim(),
      attendance_status || 'present',
      notes ? String(notes).trim() : '',
      req.user!.id
    );

  recordAudit(req.user!, 'CREATE_MEAL_DISTRIBUTION', 'meal_distribution', Number(info.lastInsertRowid), String(menu_item));
  const created = db.prepare('SELECT * FROM meal_distributions WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ distribution: created });
});

router.delete('/distributions/:id', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare('DELETE FROM meal_distributions WHERE id = ?').run(id);
  recordAudit(req.user!, 'DELETE_MEAL_DISTRIBUTION', 'meal_distribution', id, 'Deleted meal distribution record');
  res.json({ message: 'Distribution entry removed.' });
});

// Reports & Analytics
router.get('/reports/summary', requireAuth, requireRole('admin', 'worker'), (req, res) => {
  const db = getDb();
  const startDate = String(req.query.start_date || '2025-01-01');
  const endDate = String(req.query.end_date || '2027-12-31');
  const centreId = req.query.centre_id ? Number(req.query.centre_id) : null;

  let childFilter = 'WHERE c.is_active = 1';
  const params: Array<string | number> = [];
  if (centreId) {
    childFilter += ' AND c.centre_id = ?';
    params.push(centreId);
  }

  const growthRows = db
    .prepare(
      `SELECT gr.*, c.child_code, c.full_name, c.gender, ac.name as centre_name
       FROM growth_records gr
       JOIN children c ON c.id = gr.child_id
       JOIN anganwadi_centres ac ON ac.id = c.centre_id
       ${childFilter}
       AND gr.measurement_date BETWEEN ? AND ?
       ORDER BY gr.measurement_date DESC`
    )
    .all(...params, startDate, endDate);

  const followUps = db
    .prepare(
      `SELECT fu.*, c.child_code, c.full_name, ac.name as centre_name
       FROM follow_ups fu
       JOIN children c ON c.id = fu.child_id
       JOIN anganwadi_centres ac ON ac.id = c.centre_id
       ${childFilter}
       ORDER BY fu.due_date ASC`
    )
    .all(...params);

  const distSummary = db
    .prepare(
      `SELECT ac.name as centre_name, md.meal_type, COUNT(*) as servings
       FROM meal_distributions md
       JOIN anganwadi_centres ac ON ac.id = md.centre_id
       WHERE md.distribution_date BETWEEN ? AND ?
       ${centreId ? 'AND md.centre_id = ?' : ''}
       GROUP BY ac.id, md.meal_type`
    )
    .all(...(centreId ? [startDate, endDate, centreId] : [startDate, endDate]));

  const centreStats = db
    .prepare(
      `SELECT ac.id, ac.code, ac.name, ac.district, ac.capacity,
        COUNT(DISTINCT c.id) as enrolled_children,
        COUNT(DISTINCT CASE WHEN fu.status IN ('pending', 'scheduled') THEN fu.child_id END) as follow_up_children
       FROM anganwadi_centres ac
       LEFT JOIN children c ON c.centre_id = ac.id AND c.is_active = 1
       LEFT JOIN follow_ups fu ON fu.child_id = c.id
       WHERE ac.is_active = 1
       GROUP BY ac.id`
    )
    .all();

  res.json({
    growth_records: growthRows,
    follow_ups: followUps,
    distribution_summary: distSummary,
    centre_stats: centreStats,
  });
});

// Notifications
router.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const notifications = db
    .prepare(
      `SELECT n.*, c.full_name as child_name, c.child_code
       FROM notifications n
       LEFT JOIN children c ON c.id = n.child_id
       WHERE n.user_id = ?
       ORDER BY n.is_read ASC, n.created_at DESC, n.id DESC`
    )
    .all(req.user!.id);
  res.json({ notifications });
});

router.patch('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ message: 'Notification marked as read.' });
});

router.patch('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ message: 'All notifications marked as read.' });
});

// Admin-only routes
router.get('/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const db = getDb();
  const users = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.centre_id, u.is_active, u.created_at, ac.name as centre_name
       FROM users u
       LEFT JOIN anganwadi_centres ac ON ac.id = u.centre_id
       ORDER BY u.id ASC`
    )
    .all();

  const links = db
    .prepare(
      `SELECT pcl.id, pcl.parent_user_id, pcl.child_id, pcl.relationship_type, u.full_name as parent_name, c.full_name as child_name, c.child_code
       FROM parent_child_links pcl
       JOIN users u ON u.id = pcl.parent_user_id
       JOIN children c ON c.id = pcl.child_id`
    )
    .all();

  const datasets = db
    .prepare(
      `SELECT ds.*, u.full_name as imported_by_name
       FROM dataset_sources ds
       LEFT JOIN users u ON u.id = ds.imported_by
       ORDER BY ds.imported_at DESC`
    )
    .all();

  const settings = db.prepare('SELECT * FROM system_settings ORDER BY key ASC').all();
  const feedback = db.prepare('SELECT * FROM contact_feedback ORDER BY created_at DESC LIMIT 50').all();
  const auditLogs = db
    .prepare(
      `SELECT al.*, u.full_name as actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC LIMIT 50`
    )
    .all();

  res.json({
    users,
    parent_child_links: links,
    datasets,
    settings,
    feedback,
    audit_logs: auditLogs,
  });
});

router.post('/admin/centres', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  if (!b.code || !b.name || !b.district || !b.state || !b.village_ward || !b.address) {
    res.status(400).json({ error: 'All centre details are required.' });
    return;
  }
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO anganwadi_centres (code, name, district, state, village_ward, address, capacity, contact_phone, worker_in_charge)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(b.code).trim(),
      String(b.name).trim(),
      String(b.district).trim(),
      String(b.state).trim(),
      String(b.village_ward).trim(),
      String(b.address).trim(),
      Number(b.capacity || 40),
      String(b.contact_phone || '').trim(),
      String(b.worker_in_charge || '').trim()
    );
  recordAudit(req.user!, 'CREATE_CENTRE', 'anganwadi_centre', Number(info.lastInsertRowid), String(b.name));
  res.status(201).json({ id: info.lastInsertRowid });
});

router.put('/admin/centres/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const db = getDb();
  db.prepare(
    `UPDATE anganwadi_centres SET
      name = COALESCE(?, name),
      district = COALESCE(?, district),
      state = COALESCE(?, state),
      village_ward = COALESCE(?, village_ward),
      address = COALESCE(?, address),
      capacity = COALESCE(?, capacity),
      contact_phone = COALESCE(?, contact_phone),
      worker_in_charge = COALESCE(?, worker_in_charge),
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.name ?? null,
    b.district ?? null,
    b.state ?? null,
    b.village_ward ?? null,
    b.address ?? null,
    b.capacity !== undefined ? Number(b.capacity) : null,
    b.contact_phone ?? null,
    b.worker_in_charge ?? null,
    id
  );
  recordAudit(req.user!, 'UPDATE_CENTRE', 'anganwadi_centre', id, 'Updated centre');
  res.json({ message: 'Centre updated.' });
});

router.post('/admin/users', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  if (!b.full_name || !b.email || !b.password || !['admin', 'worker', 'parent'].includes(b.role)) {
    res.status(400).json({ error: 'Name, email, role, and password are required.' });
    return;
  }
  const db = getDb();
  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(String(b.email).trim());
  if (exists) {
    res.status(409).json({ error: 'Email already registered.' });
    return;
  }
  const info = db
    .prepare(
      'INSERT INTO users (full_name, email, phone, password_hash, role, centre_id) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      String(b.full_name).trim(),
      String(b.email).trim().toLowerCase(),
      String(b.phone || '').trim(),
      hashPassword(String(b.password)),
      b.role,
      b.centre_id ? Number(b.centre_id) : null
    );
  recordAudit(req.user!, 'CREATE_USER', 'user', Number(info.lastInsertRowid), `Role ${b.role}`);
  res.status(201).json({ id: info.lastInsertRowid });
});

router.patch('/admin/users/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { role, is_active, centre_id } = req.body ?? {};
  const db = getDb();
  if (id === req.user!.id && is_active === false) {
    res.status(400).json({ error: 'You cannot deactivate your own active admin account.' });
    return;
  }
  db.prepare(
    `UPDATE users SET
      role = COALESCE(?, role),
      is_active = COALESCE(?, is_active),
      centre_id = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    ['admin', 'worker', 'parent'].includes(role) ? role : null,
    is_active !== undefined ? (is_active ? 1 : 0) : null,
    centre_id !== undefined ? (centre_id ? Number(centre_id) : null) : null,
    id
  );
  recordAudit(req.user!, 'UPDATE_USER', 'user', id, 'Updated user permissions/status');
  res.json({ message: 'User updated.' });
});

router.post('/admin/parent-links', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const { parent_user_id, child_id, relationship_type } = req.body ?? {};
  if (!parent_user_id || !child_id) {
    res.status(400).json({ error: 'Parent user and child are required.' });
    return;
  }
  const db = getDb();
  db.prepare(
    'INSERT OR IGNORE INTO parent_child_links (parent_user_id, child_id, relationship_type) VALUES (?, ?, ?)'
  ).run(Number(parent_user_id), Number(child_id), String(relationship_type || 'Parent / Guardian'));
  recordAudit(req.user!, 'LINK_PARENT_CHILD', 'parent_child_link', `${parent_user_id}-${child_id}`, 'Linked parent to child');
  res.status(201).json({ message: 'Parent linked to child successfully.' });
});

router.delete('/admin/parent-links/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare('DELETE FROM parent_child_links WHERE id = ?').run(id);
  recordAudit(req.user!, 'UNLINK_PARENT_CHILD', 'parent_child_link', id, 'Removed parent link');
  res.json({ message: 'Parent link removed.' });
});

router.put('/admin/settings', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const { key, value } = req.body ?? {};
  if (!key || value === undefined) {
    res.status(400).json({ error: 'Setting key and value are required.' });
    return;
  }
  const db = getDb();
  db.prepare("UPDATE system_settings SET value = ?, updated_at = datetime('now') WHERE key = ?").run(String(value), String(key));
  recordAudit(req.user!, 'UPDATE_SETTING', 'system_setting', String(key), String(value));
  res.json({ message: 'Setting saved.' });
});

// SQLite Local Database Backup & Restore
router.get('/admin/backup', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
  const db = getDb();
  const stamp = new Date().toISOString().slice(0, 10);
  const backupFile = path.resolve(BACKUPS_DIR, `anganwadi-backup-${stamp}-${Date.now()}.db`);
  if (!backupFile.startsWith(BACKUPS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid backup path.' });
    return;
  }

  try {
    db.pragma('wal_checkpoint(FULL)');
    await db.backup(backupFile);
    recordAudit(req.user!, 'DB_BACKUP', 'database', stamp, 'Exported SQLite backup');
    res.download(backupFile, `anganwadi-backup-${stamp}.db`, () => {
      if (fs.existsSync(backupFile)) {
        fs.unlinkSync(backupFile);
      }
    });
  } catch {
    res.status(500).json({ error: 'Failed to generate SQLite database backup.' });
  }
});

router.post(
  '/admin/restore',
  requireAuth,
  requireRole('admin'),
  uploadDb.single('database'),
  (req: AuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please upload a valid .db SQLite backup file.' });
      return;
    }

    const header = req.file.buffer.subarray(0, 16).toString('utf8');
    if (!header.startsWith('SQLite format 3')) {
      res.status(400).json({ error: 'Invalid file format: uploaded file is not a valid SQLite 3 database.' });
      return;
    }

    const tempPath = path.resolve(BACKUPS_DIR, `restore-verify-${Date.now()}.db`);
    if (!tempPath.startsWith(BACKUPS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid temporary restore path.' });
      return;
    }

    try {
      fs.writeFileSync(tempPath, req.file.buffer);
      const verifyDb = new Database(tempPath, { readonly: true });
      const tables = verifyDb
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all() as Array<{ name: string }>;
      const names = new Set(tables.map((t) => t.name));
      verifyDb.close();

      if (!names.has('users') || !names.has('children') || !names.has('growth_records')) {
        fs.unlinkSync(tempPath);
        res.status(400).json({ error: 'Uploaded SQLite file is missing required Smart Anganwadi tables.' });
        return;
      }

      const currentDb = getDb();
      currentDb.close();
      fs.copyFileSync(tempPath, DB_PATH);
      for (const suffix of ['-wal', '-shm']) {
        if (fs.existsSync(DB_PATH + suffix)) {
          fs.unlinkSync(DB_PATH + suffix);
        }
      }
      fs.unlinkSync(tempPath);
      resetDbConnection();
      recordAudit(req.user!, 'DB_RESTORE', 'database', 'anganwadi.db', 'Restored SQLite database from backup');
      res.json({ message: 'Database restored successfully from backup.' });
    } catch {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      resetDbConnection();
      res.status(500).json({ error: 'Database restore failed. Original database preserved.' });
    }
  }
);

export default router;
