import { Router } from 'express';
import { getDb } from '../db/schema.ts';
import {
  AuthedRequest,
  canAccessChild,
  recordAudit,
  requireAuth,
  requireRole,
} from '../core/auth.ts';
import { calculateAgeMonths, evaluateGrowth, getWhoMedianSeries } from '../services/whoGrowth.ts';
import { getAgeNutritionReference } from '../services/mealPlanner.ts';

const router = Router();

router.use(requireAuth);

router.get('/growth/who-reference', (req, res) => {
  const gender = req.query.gender === 'female' ? 'female' : 'male';
  const metric = req.query.metric === 'hfa' ? 'hfa' : 'wfa';
  res.json({
    gender,
    metric,
    series: getWhoMedianSeries(gender, metric),
    source: 'WHO Child Growth Standards (2006, 0–60m) & WHO Growth Reference (2007, 61–72m)',
  });
});

router.get('/children', (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const search = String(req.query.search || '').trim();
  const centreId = req.query.centre_id ? Number(req.query.centre_id) : null;
  const gender = req.query.gender ? String(req.query.gender) : '';
  const followUpOnly = req.query.follow_up === 'true';

  let sql = `
    SELECT c.*, ac.name as centre_name, ac.code as centre_code,
      (SELECT gr.weight_kg FROM growth_records gr WHERE gr.child_id = c.id ORDER BY gr.measurement_date DESC, gr.id DESC LIMIT 1) as latest_weight_kg,
      (SELECT gr.height_cm FROM growth_records gr WHERE gr.child_id = c.id ORDER BY gr.measurement_date DESC, gr.id DESC LIMIT 1) as latest_height_cm,
      (SELECT gr.measurement_date FROM growth_records gr WHERE gr.child_id = c.id ORDER BY gr.measurement_date DESC, gr.id DESC LIMIT 1) as latest_measurement_date,
      (SELECT gr.wfa_status FROM growth_records gr WHERE gr.child_id = c.id ORDER BY gr.measurement_date DESC, gr.id DESC LIMIT 1) as latest_wfa_status,
      (SELECT gr.requires_follow_up FROM growth_records gr WHERE gr.child_id = c.id ORDER BY gr.measurement_date DESC, gr.id DESC LIMIT 1) as latest_requires_follow_up
    FROM children c
    JOIN anganwadi_centres ac ON ac.id = c.centre_id
    WHERE c.is_active = 1
  `;
  const params: Array<string | number> = [];

  if (user.role === 'parent') {
    sql += ` AND c.id IN (SELECT child_id FROM parent_child_links WHERE parent_user_id = ?)`;
    params.push(user.id);
  }
  if (centreId) {
    sql += ` AND c.centre_id = ?`;
    params.push(centreId);
  }
  if (gender === 'male' || gender === 'female') {
    sql += ` AND c.gender = ?`;
    params.push(gender);
  }
  if (search) {
    sql += ` AND (lower(c.full_name) LIKE lower(?) OR lower(c.child_code) LIKE lower(?) OR lower(c.parent_name) LIKE lower(?) OR lower(c.village_address) LIKE lower(?))`;
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern);
  }
  if (followUpOnly) {
    sql += ` AND EXISTS (SELECT 1 FROM follow_ups fu WHERE fu.child_id = c.id AND fu.status IN ('pending', 'scheduled'))`;
  }

  sql += ' ORDER BY c.id DESC';

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const todayIso = new Date().toISOString().slice(0, 10);

  const enriched = rows.map((row) => ({
    ...row,
    allergies: (() => {
      try {
        return JSON.parse(String(row.allergies || '[]'));
      } catch {
        return [];
      }
    })(),
    age_months: calculateAgeMonths(String(row.date_of_birth), todayIso),
  }));

  res.json({ children: enriched });
});

router.post('/parent/link-child', requireRole('parent'), (req: AuthedRequest, res) => {
  const { child_code, parent_phone, relationship_type } = req.body ?? {};
  const trimmedCode = child_code ? String(child_code).trim() : '';
  const normalizedPhone = parent_phone ? String(parent_phone).replace(/\D/g, '').slice(-10) : '';

  if (!trimmedCode || normalizedPhone.length < 10) {
    res.status(400).json({ error: 'Child Key and registered 10-digit parent mobile number are required.' });
    return;
  }

  const db = getDb();
  const child = db
    .prepare('SELECT id, child_code, full_name, parent_phone, centre_id FROM children WHERE upper(child_code) = upper(?) AND is_active = 1')
    .get(trimmedCode) as
    | { id: number; child_code: string; full_name: string; parent_phone: string; centre_id: number }
    | undefined;

  if (!child) {
    res.status(404).json({
      error: `No active child found with Child Key "${trimmedCode}". Please verify the key with your Anganwadi worker.`,
    });
    return;
  }

  const registeredPhone = child.parent_phone.replace(/\D/g, '').slice(-10);
  if (registeredPhone !== normalizedPhone) {
    res.status(403).json({
      error: `The mobile number does not match the parent mobile registered for Child Key ${child.child_code}.`,
    });
    return;
  }

  db.prepare('INSERT OR IGNORE INTO parent_child_links (parent_user_id, child_id, relationship_type) VALUES (?, ?, ?)').run(
    req.user!.id,
    child.id,
    relationship_type ? String(relationship_type).trim() : 'Parent / Guardian'
  );
  db.prepare('UPDATE users SET centre_id = COALESCE(centre_id, ?) WHERE id = ?').run(child.centre_id, req.user!.id);

  recordAudit(req.user!, 'LINK_CHILD_BY_KEY', 'child', child.id, `Parent linked to ${child.child_code}`);
  res.json({
    child_id: child.id,
    child_code: child.child_code,
    child_name: child.full_name,
    message: `Linked to ${child.full_name} (${child.child_code}).`,
  });
});

router.post('/children', requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const {
    full_name,
    date_of_birth,
    gender,
    parent_name,
    parent_phone,
    village_address,
    centre_id,
    registration_date,
    dietary_preference,
    allergies,
    notes,
  } = req.body ?? {};

  if (!full_name || !date_of_birth || !gender || !parent_name || !parent_phone || !village_address || !centre_id) {
    res.status(400).json({ error: 'All mandatory child registration fields are required.' });
    return;
  }

  const db = getDb();
  const countRow = db.prepare('SELECT MAX(id) as max_id FROM children').get() as { max_id: number | null };
  const nextNum = (countRow.max_id ?? 0) + 1;
  const year = new Date().getFullYear();
  const childCode = `AWC-${year}-${String(nextNum).padStart(3, '0')}`;

  const allergyArr = Array.isArray(allergies)
    ? allergies.map((a) => String(a).trim()).filter(Boolean)
    : typeof allergies === 'string'
    ? allergies
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const regDate = registration_date || new Date().toISOString().slice(0, 10);

  const info = db
    .prepare(
      `INSERT INTO children (
        child_code, full_name, date_of_birth, gender, parent_name, parent_phone,
        village_address, centre_id, registration_date, dietary_preference, allergies, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      childCode,
      String(full_name).trim(),
      String(date_of_birth),
      gender === 'female' ? 'female' : 'male',
      String(parent_name).trim(),
      String(parent_phone).trim(),
      String(village_address).trim(),
      Number(centre_id),
      regDate,
      ['vegetarian', 'eggetarian', 'non_vegetarian'].includes(dietary_preference) ? dietary_preference : 'vegetarian',
      JSON.stringify(allergyArr),
      notes ? String(notes).trim() : '',
      req.user!.id
    );

  const childId = Number(info.lastInsertRowid);
  recordAudit(req.user!, 'CREATE_CHILD', 'child', childId, `Registered ${childCode}`);
  const created = db.prepare('SELECT * FROM children WHERE id = ?').get(childId);
  res.status(201).json({ child: created });
});

router.get('/children/:id', (req: AuthedRequest, res) => {
  const childId = Number(req.params.id);
  if (!Number.isFinite(childId)) {
    res.status(400).json({ error: 'Invalid child ID.' });
    return;
  }
  if (!canAccessChild(req.user!, childId)) {
    res.status(403).json({ error: 'Access denied. Parents may only view linked children.' });
    return;
  }

  const db = getDb();
  const child = db
    .prepare(
      `SELECT c.*, ac.name as centre_name, ac.code as centre_code, ac.district, ac.state
       FROM children c
       JOIN anganwadi_centres ac ON ac.id = c.centre_id
       WHERE c.id = ? AND c.is_active = 1`
    )
    .get(childId) as Record<string, unknown> | undefined;

  if (!child) {
    res.status(404).json({ error: 'Child profile not found.' });
    return;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const ageMonths = calculateAgeMonths(String(child.date_of_birth), todayIso);

  const growthRecords = db
    .prepare('SELECT * FROM growth_records WHERE child_id = ? ORDER BY measurement_date ASC, id ASC')
    .all(childId);

  const assessments = db
    .prepare('SELECT * FROM nutrition_assessments WHERE child_id = ? ORDER BY assessment_date DESC, id DESC')
    .all(childId);

  const mealPlans = db
    .prepare('SELECT * FROM meal_plans WHERE child_id = ? ORDER BY created_at DESC')
    .all(childId) as Array<Record<string, unknown>>;

  const mealPlansWithItems = mealPlans.map((mp) => ({
    ...mp,
    items: db.prepare('SELECT * FROM meal_plan_items WHERE meal_plan_id = ?').all(Number(mp.id)),
  }));

  const distributions = db
    .prepare('SELECT * FROM meal_distributions WHERE child_id = ? ORDER BY distribution_date DESC, id DESC LIMIT 30')
    .all(childId);

  const followUps = db
    .prepare('SELECT * FROM follow_ups WHERE child_id = ? ORDER BY created_at DESC')
    .all(childId);

  res.json({
    child: {
      ...child,
      allergies: (() => {
        try {
          return JSON.parse(String(child.allergies || '[]'));
        } catch {
          return [];
        }
      })(),
      age_months: ageMonths,
    },
    nutrition_reference: getAgeNutritionReference(ageMonths),
    growth_records: growthRecords,
    nutrition_assessments: assessments,
    meal_plans: mealPlansWithItems,
    meal_distributions: distributions,
    follow_ups: followUps,
  });
});

router.put('/children/:id', (req: AuthedRequest, res) => {
  const childId = Number(req.params.id);
  if (!canAccessChild(req.user!, childId)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM children WHERE id = ? AND is_active = 1').get(childId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Child profile not found.' });
    return;
  }

  const body = req.body ?? {};
  const allergyArr = Array.isArray(body.allergies)
    ? body.allergies.map((a: unknown) => String(a).trim()).filter(Boolean)
    : typeof body.allergies === 'string'
    ? body.allergies
        .split(',')
        .map((a: string) => a.trim())
        .filter(Boolean)
    : JSON.parse(String(existing.allergies || '[]'));

  // Parents may update dietary preference, allergies, notes, or phone correction; workers/admins can update all fields
  if (req.user!.role === 'parent') {
    db.prepare(
      `UPDATE children SET
        parent_phone = ?,
        dietary_preference = ?,
        allergies = ?,
        notes = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      body.parent_phone ? String(body.parent_phone).trim() : existing.parent_phone,
      ['vegetarian', 'eggetarian', 'non_vegetarian'].includes(body.dietary_preference)
        ? body.dietary_preference
        : existing.dietary_preference,
      JSON.stringify(allergyArr),
      body.notes !== undefined ? String(body.notes) : existing.notes,
      childId
    );
  } else {
    db.prepare(
      `UPDATE children SET
        full_name = ?,
        date_of_birth = ?,
        gender = ?,
        parent_name = ?,
        parent_phone = ?,
        village_address = ?,
        centre_id = ?,
        dietary_preference = ?,
        allergies = ?,
        notes = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      body.full_name ? String(body.full_name).trim() : existing.full_name,
      body.date_of_birth || existing.date_of_birth,
      body.gender === 'female' ? 'female' : body.gender === 'male' ? 'male' : existing.gender,
      body.parent_name ? String(body.parent_name).trim() : existing.parent_name,
      body.parent_phone ? String(body.parent_phone).trim() : existing.parent_phone,
      body.village_address ? String(body.village_address).trim() : existing.village_address,
      body.centre_id ? Number(body.centre_id) : existing.centre_id,
      ['vegetarian', 'eggetarian', 'non_vegetarian'].includes(body.dietary_preference)
        ? body.dietary_preference
        : existing.dietary_preference,
      JSON.stringify(allergyArr),
      body.notes !== undefined ? String(body.notes) : existing.notes,
      childId
    );
  }

  recordAudit(req.user!, 'UPDATE_CHILD', 'child', childId, 'Updated child profile');
  const updated = db.prepare('SELECT * FROM children WHERE id = ?').get(childId);
  res.json({ child: updated });
});

router.delete('/children/:id', requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const childId = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT child_code FROM children WHERE id = ? AND is_active = 1').get(childId) as
    | { child_code: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Child record not found.' });
    return;
  }

  // Soft-archive to preserve audit integrity unless hard delete requested
  db.prepare("UPDATE children SET is_active = 0, updated_at = datetime('now') WHERE id = ?").run(childId);
  recordAudit(req.user!, 'ARCHIVE_CHILD', 'child', childId, `Archived ${existing.child_code}`);
  res.json({ message: `Child record ${existing.child_code} archived safely.` });
});

router.post('/children/:id/growth', requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const childId = Number(req.params.id);
  const { measurement_date, weight_kg, height_cm, measurement_method, notes } = req.body ?? {};
  const w = Number(weight_kg);
  const h = Number(height_cm);

  if (!measurement_date || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || w >= 60 || h <= 30 || h >= 160) {
    res.status(400).json({ error: 'Valid measurement date, weight (0–60 kg), and height (30–160 cm) are required.' });
    return;
  }

  const db = getDb();
  const child = db
    .prepare('SELECT id, full_name, date_of_birth, gender FROM children WHERE id = ? AND is_active = 1')
    .get(childId) as { id: number; full_name: string; date_of_birth: string; gender: 'male' | 'female' } | undefined;

  if (!child) {
    res.status(404).json({ error: 'Child not found.' });
    return;
  }

  const method = measurement_method === 'recumbent_length' ? 'recumbent_length' : 'standing_height';
  const evalResult = evaluateGrowth({
    gender: child.gender,
    dob: child.date_of_birth,
    measurementDate: String(measurement_date),
    weightKg: w,
    heightCm: h,
    measurementMethod: method,
  });

  const info = db
    .prepare(
      `INSERT INTO growth_records (
        child_id, measurement_date, age_months, weight_kg, height_cm, measurement_method,
        wfa_zscore, hfa_zscore, wfh_zscore, bmi, bmi_zscore,
        wfa_status, hfa_status, wfh_status, screening_summary, reference_standard_note, requires_follow_up, notes, recorded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      childId,
      String(measurement_date),
      evalResult.age_months,
      w,
      h,
      method,
      evalResult.wfa_zscore,
      evalResult.hfa_zscore,
      evalResult.wfh_zscore,
      evalResult.bmi,
      evalResult.bmi_zscore,
      evalResult.wfa_status,
      evalResult.hfa_status,
      evalResult.wfh_status,
      evalResult.screening_summary,
      evalResult.reference_standard_note,
      evalResult.requires_follow_up ? 1 : 0,
      notes ? String(notes).trim() : '',
      req.user!.id
    );

  const growthId = Number(info.lastInsertRowid);

  if (evalResult.requires_follow_up) {
    const dueDate = new Date(String(measurement_date) + 'T00:00:00Z');
    dueDate.setUTCDate(dueDate.getUTCDate() + 14);
    const dueIso = dueDate.toISOString().slice(0, 10);
    const priority =
      (evalResult.wfa_zscore ?? 0) < -3 || (evalResult.wfh_zscore ?? 0) < -3 ? 'urgent_referral' : 'priority';

    db.prepare(
      `INSERT INTO follow_ups (child_id, growth_record_id, reason, priority, due_date, status, resolution_notes, assigned_to)
       VALUES (?, ?, ?, ?, ?, 'pending', '', ?)`
    ).run(childId, growthId, evalResult.screening_summary, priority, dueIso, req.user!.id);

    // Notify worker and linked parents
    db.prepare(
      `INSERT INTO notifications (user_id, child_id, category, title, message)
       VALUES (?, ?, 'follow_up_alert', ?, ?)`
    ).run(
      req.user!.id,
      childId,
      `Follow-up alert for ${child.full_name}`,
      evalResult.screening_summary
    );

    const linkedParents = db
      .prepare('SELECT parent_user_id FROM parent_child_links WHERE child_id = ?')
      .all(childId) as Array<{ parent_user_id: number }>;
    for (const lp of linkedParents) {
      db.prepare(
        `INSERT INTO notifications (user_id, child_id, category, title, message)
         VALUES (?, ?, 'parent_update', ?, ?)`
      ).run(
        lp.parent_user_id,
        childId,
        `New growth measurement recorded for ${child.full_name}`,
        `A growth check (${w} kg, ${h} cm) was logged. Your Anganwadi worker has flagged a routine follow-up check.`
      );
    }
  }

  recordAudit(req.user!, 'CREATE_GROWTH_RECORD', 'growth_record', growthId, `Child ${childId}: ${w}kg, ${h}cm`);
  const record = db.prepare('SELECT * FROM growth_records WHERE id = ?').get(growthId);
  res.status(201).json({ growth_record: record });
});

router.delete('/growth/:id', requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT id FROM growth_records WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Growth record not found.' });
    return;
  }
  db.prepare('DELETE FROM growth_records WHERE id = ?').run(id);
  recordAudit(req.user!, 'DELETE_GROWTH_RECORD', 'growth_record', id, 'Deleted growth measurement');
  res.json({ message: 'Measurement removed.' });
});

router.post('/children/:id/assessments', requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const childId = Number(req.params.id);
  const {
    assessment_date,
    dietary_notes,
    meals_per_day,
    estimated_calories_kcal,
    estimated_protein_g,
    follow_up_suggestions,
  } = req.body ?? {};

  const db = getDb();
  const child = db.prepare('SELECT id, date_of_birth, dietary_preference FROM children WHERE id = ?').get(childId) as
    | { id: number; date_of_birth: string; dietary_preference: string }
    | undefined;
  if (!child) {
    res.status(404).json({ error: 'Child not found.' });
    return;
  }

  const latestGrowth = db
    .prepare('SELECT * FROM growth_records WHERE child_id = ? ORDER BY measurement_date DESC, id DESC LIMIT 1')
    .get(childId) as
    | { id: number; age_months: number; wfa_zscore: number | null; hfa_zscore: number | null; wfh_zscore: number | null }
    | undefined;

  const dateStr = assessment_date || new Date().toISOString().slice(0, 10);
  const ageMonths = latestGrowth?.age_months ?? calculateAgeMonths(child.date_of_birth, dateStr);
  const ref = getAgeNutritionReference(ageMonths);

  const estCal = estimated_calories_kcal !== undefined && estimated_calories_kcal !== '' ? Number(estimated_calories_kcal) : null;
  const estProt = estimated_protein_g !== undefined && estimated_protein_g !== '' ? Number(estimated_protein_g) : null;

  const gaps: string[] = [];
  if (estCal !== null && estCal < ref.energy_kcal * 0.85) {
    gaps.push(`Recorded daily energy estimate (${estCal} kcal) is below general reference (${ref.energy_kcal} kcal).`);
  }
  if (estProt !== null && estProt < ref.protein_g * 0.85) {
    gaps.push(`Recorded protein intake estimate (${estProt} g) is below general reference (${ref.protein_g} g).`);
  }
  if (estCal === null && estProt === null) {
    gaps.push('Actual 24-hour dietary intake quantities were not entered; nutritional intake gaps cannot be quantified from anthropometry alone.');
  }
  if (latestGrowth && ((latestGrowth.wfa_zscore ?? 0) < -2 || (latestGrowth.wfh_zscore ?? 0) < -2)) {
    gaps.push('Growth screening shows low weight indicator; evaluate meal frequency, illness recovery, and dietary energy density.');
  }

  const recGroups = [
    'Cereals & Millets (Ragi, Parboiled Rice)',
    'Pulses & Legumes (Moong Dal, Masoor Dal)',
    'Leafy & Vitamin A Vegetables (Spinach, Pumpkin, Carrot)',
    'Seasonal Fruits (Papaya, Banana, Guava)',
  ];
  if (child.dietary_preference !== 'vegetarian') {
    recGroups.push('Eggs (where accepted)');
  }

  const info = db
    .prepare(
      `INSERT INTO nutrition_assessments (
        child_id, growth_record_id, assessment_date, dietary_notes, recorded_intake_summary,
        estimated_calories_kcal, estimated_protein_g, potential_gaps, recommended_food_groups,
        follow_up_suggestions, data_basis_note, assessed_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      childId,
      latestGrowth?.id ?? null,
      dateStr,
      dietary_notes ? String(dietary_notes).trim() : '',
      JSON.stringify({ meals_per_day: meals_per_day ? Number(meals_per_day) : null }),
      estCal,
      estProt,
      JSON.stringify(gaps),
      JSON.stringify(recGroups),
      follow_up_suggestions
        ? String(follow_up_suggestions).trim()
        : 'Continue diverse age-appropriate Indian meals and monitor growth monthly. Consult PHC/ANM for any clinical deficiency testing.',
      'Basis: Combines measured WHO anthropometric indicators, worker-entered dietary recall estimates, and general ICMR-NIN age guidance. Anthropometry alone does not diagnose micronutrient deficiencies.',
      req.user!.id
    );

  recordAudit(req.user!, 'CREATE_ASSESSMENT', 'nutrition_assessment', Number(info.lastInsertRowid), `Child ${childId}`);
  const created = db.prepare('SELECT * FROM nutrition_assessments WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ assessment: created });
});

router.patch('/follow-ups/:id', requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, resolution_notes } = req.body ?? {};
  const allowed = ['pending', 'scheduled', 'completed', 'dismissed'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid follow-up status.' });
    return;
  }
  const db = getDb();
  db.prepare(
    `UPDATE follow_ups SET status = ?, resolution_notes = COALESCE(?, resolution_notes), updated_at = datetime('now') WHERE id = ?`
  ).run(status, resolution_notes !== undefined ? String(resolution_notes) : null, id);

  recordAudit(req.user!, 'UPDATE_FOLLOW_UP', 'follow_up', id, `Status -> ${status}`);
  const updated = db.prepare('SELECT * FROM follow_ups WHERE id = ?').get(id);
  res.json({ follow_up: updated });
});

export default router;
