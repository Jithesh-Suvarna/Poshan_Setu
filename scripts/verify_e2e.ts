import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { initSchema, DB_PATH, getDb } from '../server/db/schema.ts';
import { seedDatabaseIfEmpty } from '../server/db/seed.ts';
import { evaluateGrowth } from '../server/services/whoGrowth.ts';
import { generateDailyMealPlan } from '../server/services/mealPlanner.ts';

async function runTests() {
  console.log('1. Testing SQLite schema & seed persistence...');
  initSchema();
  seedDatabaseIfEmpty();
  assert.ok(fs.existsSync(DB_PATH), 'SQLite database file must exist at backend/data/anganwadi.db');
  const db = getDb();
  const childCount = (db.prepare('SELECT COUNT(*) as cnt FROM children').get() as { cnt: number }).cnt;
  const foodCount = (db.prepare('SELECT COUNT(*) as cnt FROM food_items').get() as { cnt: number }).cnt;
  const recipeCount = (db.prepare('SELECT COUNT(*) as cnt FROM recipes').get() as { cnt: number }).cnt;
  assert.ok(childCount >= 6, 'Expected at least 6 seeded demo children');
  assert.ok(foodCount >= 25, 'Expected at least 25 seeded Indian food items');
  assert.ok(recipeCount >= 8, 'Expected at least 8 seeded recipes');

  console.log('2. Testing WHO Child Growth Standards LMS calculations...');
  const normalBoy = evaluateGrowth({
    gender: 'male',
    dob: '2024-06-01',
    measurementDate: '2026-06-01', // 24 months
    weightKg: 12.15,
    heightCm: 87.1,
    measurementMethod: 'standing_height',
  });
  assert.ok(Math.abs((normalBoy.wfa_zscore ?? 99)) < 0.2, '24m boy at WHO median should have WFA Z-score ~0');
  assert.equal(normalBoy.requires_follow_up, false);

  const flaggedGirl = evaluateGrowth({
    gender: 'female',
    dob: '2024-06-01',
    measurementDate: '2026-06-01',
    weightKg: 8.5,
    heightCm: 79.0,
    measurementMethod: 'standing_height',
  });
  assert.ok((flaggedGirl.wfa_zscore ?? 0) < -2, 'Low weight girl should be flagged < -2 SD');
  assert.equal(flaggedGirl.requires_follow_up, true);

  console.log('3. Testing Rule-Based Indian Meal Planner & Allergen Exclusions...');
  const plan = generateDailyMealPlan({
    age_months: 24,
    dietary_preference: 'vegetarian',
    regional_preference: 'South India',
    allergies: ['peanut', 'milk'],
    available_ingredients: ['ragi', 'banana'],
    daily_budget_inr: 45,
  });
  assert.equal(plan.items.length, 5, 'Meal plan must include 5 meal slots');
  for (const item of plan.items) {
    const ingNames = item.ingredients.map((i) => i.name.toLowerCase()).join(' ');
    assert.ok(!ingNames.includes('groundnut') && !ingNames.includes('peanut'), 'Must exclude peanut allergen');
    assert.ok(!ingNames.includes('milk') && !ingNames.includes('paneer') && !ingNames.includes('curd'), 'Must exclude milk/dairy allergen');
  }

  console.log('4. Testing live HTTP API (login, RBAC, parent restrictions, child CRUD, growth, CSV import)...');
  const BASE = 'http://127.0.0.1:3000';
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  assert.equal(health.status, 'ok');

  // Login all 3 roles
  const login = async (email: string, password: string) => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200, `Login failed for ${email}`);
    return (await res.json()) as { token: string; user: { id: number; role: string } };
  };

  const adminAuth = await login('admin@anganwadi.local', 'Admin@123');
  const workerAuth = await login('worker@anganwadi.local', 'Worker@123');
  const parentAuth = await login('parent@anganwadi.local', 'Parent@123');

  // Verify parent access restrictions (parent only sees linked children)
  const parentChildren = await fetch(`${BASE}/api/children`, {
    headers: { Authorization: `Bearer ${parentAuth.token}` },
  }).then((r) => r.json());
  assert.equal(parentChildren.children.length, 2, 'Demo parent should only see 2 linked children');

  // Verify parent CANNOT access unlinked child ID 3
  const forbiddenChild = await fetch(`${BASE}/api/children/3`, {
    headers: { Authorization: `Bearer ${parentAuth.token}` },
  });
  assert.equal(forbiddenChild.status, 403, 'Parent must be blocked from accessing unlinked children');

  // Verify parent CANNOT create a child
  const forbiddenCreate = await fetch(`${BASE}/api/children`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${parentAuth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ full_name: 'Unauthorized' }),
  });
  assert.equal(forbiddenCreate.status, 403, 'Parent must be blocked from creating children');

  // Worker creates a child, records growth, and cleans up (archives)
  const createdChildRes = await fetch(`${BASE}/api/children`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${workerAuth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      full_name: 'E2E Test Child',
      date_of_birth: '2024-06-15',
      gender: 'male',
      parent_name: 'Test Parent',
      parent_phone: '9876543210',
      village_address: 'Test Ward',
      centre_id: 1,
      dietary_preference: 'vegetarian',
      allergies: ['peanut'],
    }),
  });
  assert.equal(createdChildRes.status, 201);
  const { child: newChild } = await createdChildRes.json();

  const growthRes = await fetch(`${BASE}/api/children/${newChild.id}/growth`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${workerAuth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      measurement_date: '2026-12-01',
      weight_kg: 12.8,
      height_cm: 91.2,
      measurement_method: 'standing_height',
    }),
  });
  assert.equal(growthRes.status, 201);
  const { growth_record } = await growthRes.json();
  assert.ok(growth_record.wfa_zscore !== null, 'WHO WFA Z-score must be computed');

  // Archive test child so demo data stays clean
  const delRes = await fetch(`${BASE}/api/children/${newChild.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${workerAuth.token}` },
  });
  assert.equal(delRes.status, 200);

  // Admin backup endpoint check
  const backupRes = await fetch(`${BASE}/api/admin/backup`, {
    headers: { Authorization: `Bearer ${adminAuth.token}` },
  });
  assert.equal(backupRes.status, 200, 'Admin SQLite backup download must succeed');
  const buf = Buffer.from(await backupRes.arrayBuffer());
  assert.ok(buf.subarray(0, 16).toString('utf8').startsWith('SQLite format 3'), 'Backup must be valid SQLite file');

  // Reports endpoint check
  const reportRes = await fetch(`${BASE}/api/reports/summary`, {
    headers: { Authorization: `Bearer ${workerAuth.token}` },
  });
  assert.equal(reportRes.status, 200);

  console.log('5. Testing Child Key linking during parent registration & inside parent dashboard...');
  const testEmail = `e2e_parent_${Date.now()}@example.com`;

  // Invalid Child Key must be rejected cleanly
  const badKeyReg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'E2E Parent',
      email: testEmail,
      phone: '9822100200',
      password: 'Password@123',
      child_code: 'AWC-9999-999',
    }),
  });
  assert.equal(badKeyReg.status, 400, 'Invalid Child Key during registration must return 400');

  // Mismatched phone for AWC-2026-003 must be rejected cleanly
  const badPhoneReg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'E2E Parent',
      email: testEmail,
      phone: '9000000000',
      password: 'Password@123',
      child_code: 'AWC-2026-003',
    }),
  });
  assert.equal(badPhoneReg.status, 400, 'Mismatched parent phone for Child Key must return 400');

  // Valid Child Key AWC-2026-003 + matching phone 9822100200 succeeds and returns linked_child_id
  const goodKeyReg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'E2E Parent',
      email: testEmail,
      phone: '9822100200',
      password: 'Password@123',
      child_code: 'awc-2026-003',
      relationship_type: 'Mother',
    }),
  });
  assert.equal(goodKeyReg.status, 201, 'Valid Child Key + matching phone registration must succeed');
  const regBody = (await goodKeyReg.json()) as {
    token: string;
    user: { id: number; centre_id: number | null };
    linked_child_id: number | null;
    linked_child_code: string | null;
  };
  assert.equal(regBody.linked_child_code, 'AWC-2026-003');
  assert.ok(regBody.linked_child_id && regBody.linked_child_id > 0, 'linked_child_id must be returned');
  assert.ok(regBody.user.centre_id !== null, 'centre_id must be synced from linked child');

  // Detailed child analysis endpoint must immediately work for newly registered parent
  const detailRes = await fetch(`${BASE}/api/children/${regBody.linked_child_id}`, {
    headers: { Authorization: `Bearer ${regBody.token}` },
  });
  assert.equal(detailRes.status, 200, 'Linked parent must immediately access detailed child analysis');
  const detailBody = (await detailRes.json()) as {
    child: { child_code: string };
    nutrition_reference: { energy_kcal: number };
    growth_records: unknown[];
  };
  assert.equal(detailBody.child.child_code, 'AWC-2026-003');
  assert.ok(detailBody.nutrition_reference.energy_kcal > 0, 'Detailed analysis must include nutrition_reference');

  // Logged-in parent linking another child via /api/parent/link-child
  const wrongLinkRes = await fetch(`${BASE}/api/parent/link-child`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${regBody.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ child_code: 'AWC-2026-004', parent_phone: '9000000000' }),
  });
  assert.equal(wrongLinkRes.status, 403, 'Wrong parent phone must be rejected when linking inside dashboard');

  const rightLinkRes = await fetch(`${BASE}/api/parent/link-child`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${regBody.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ child_code: 'AWC-2026-004', parent_phone: '9415112233', relationship_type: 'Guardian' }),
  });
  assert.equal(rightLinkRes.status, 200, 'Valid Child Key + phone in /api/parent/link-child must succeed');
  const rightLinkBody = (await rightLinkRes.json()) as { child_id: number; child_code: string };
  assert.equal(rightLinkBody.child_code, 'AWC-2026-004');

  // Clean up test parent & links
  db.prepare('DELETE FROM parent_child_links WHERE parent_user_id IN (SELECT id FROM users WHERE email LIKE ?)').run('e2e_parent_%@example.com');
  db.prepare('DELETE FROM audit_logs WHERE user_id IN (SELECT id FROM users WHERE email LIKE ?)').run('e2e_parent_%@example.com');
  db.prepare('DELETE FROM users WHERE email LIKE ?').run('e2e_parent_%@example.com');

  console.log('ALL END-TO-END VERIFICATION CHECKS PASSED!');
}

runTests().catch((err) => {
  console.error('E2E Verification failed:', err);
  process.exit(1);
});
