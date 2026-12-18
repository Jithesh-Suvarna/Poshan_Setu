import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { getDb } from '../db/schema.ts';
import {
  AuthedRequest,
  canAccessChild,
  recordAudit,
  requireAuth,
  requireRole,
} from '../core/auth.ts';
import {
  generateDailyMealPlan,
  generateSlotRecommendation,
  recalculateRecipeNutrition,
} from '../services/mealPlanner.ts';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Public read endpoints for Healthy Indian Recipes & Public Food Reference
router.get('/public/recipes', (req, res) => {
  const db = getDb();
  const category = String(req.query.category || '').trim();
  const search = String(req.query.search || '').trim();
  const region = String(req.query.region || '').trim();

  let sql = 'SELECT * FROM recipes WHERE is_public = 1';
  const params: string[] = [];
  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (region && region !== 'All') {
    sql += ' AND region = ?';
    params.push(region);
  }
  if (search) {
    sql += ' AND (lower(title) LIKE lower(?) OR lower(dietary_tags) LIKE lower(?))';
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY id ASC';

  const recipes = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const full = recipes.map((r) => {
    const ingredients = db
      .prepare(
        `SELECT ri.id, ri.food_item_id, ri.quantity_g, ri.unit_label, f.name, f.local_name, f.calories_kcal, f.protein_g
         FROM recipe_ingredients ri
         JOIN food_items f ON f.id = ri.food_item_id
         WHERE ri.recipe_id = ?`
      )
      .all(Number(r.id));
    return {
      ...r,
      dietary_tags: JSON.parse(String(r.dietary_tags || '[]')),
      allergen_tags: JSON.parse(String(r.allergen_tags || '[]')),
      instructions: JSON.parse(String(r.instructions || '[]')),
      ingredients,
    };
  });

  res.json({ recipes: full });
});

// Authenticated Food Database routes
router.get('/foods', requireAuth, (req, res) => {
  const db = getDb();
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const status = String(req.query.verification_status || '').trim();

  let sql = 'SELECT * FROM food_items WHERE 1=1';
  const params: string[] = [];
  if (search) {
    sql += ' AND (lower(name) LIKE lower(?) OR lower(local_name) LIKE lower(?) OR lower(region) LIKE lower(?))';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (status && status !== 'All') {
    sql += ' AND verification_status = ?';
    params.push(status);
  }
  sql += ' ORDER BY name ASC';

  const foods = db.prepare(sql).all(...params);
  res.json({ foods });
});

router.get('/foods/template', requireAuth, (_req, res) => {
  const csv = [
    'name,local_name,category,region,reference_qty_g,calories_kcal,protein_g,carbs_g,fat_g,fibre_g,calcium_mg,iron_mg,vitamin_a_mcg,vitamin_c_mg,estimated_cost_inr,allergen_tags,age_min_months,source_name,source_url,dataset_version,verification_status',
    'Amaranth Leaves,Chaulai / Dantu Soppu,Leafy & Other Vegetables,Pan-Indian,100,31,3.3,2.3,0.3,4.4,330,3.9,255,83,5.0,,7,ICMR-NIN IFCT Sample,https://www.nin.res.in/ifct.html,2026.1,verified_reference',
    'Bajra Flour,Pearl Millet / Sajje,Cereals & Millets,West India,100,348,11.0,61.8,5.4,11.5,27,6.4,0,0,6.0,,9,ICMR-NIN IFCT Sample,https://www.nin.res.in/ifct.html,2026.1,verified_reference',
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="food_dataset_template.csv"');
  res.send(csv);
});

router.post('/foods', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  if (!b.name || !b.category || b.calories_kcal === undefined || b.protein_g === undefined || b.carbs_g === undefined || b.fat_g === undefined) {
    res.status(400).json({ error: 'Name, category, calories, protein, carbs, and fat are required.' });
    return;
  }

  const db = getDb();
  const allergens = Array.isArray(b.allergen_tags)
    ? b.allergen_tags
    : String(b.allergen_tags || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

  const info = db
    .prepare(
      `INSERT INTO food_items (
        name, local_name, category, region, reference_qty_g,
        calories_kcal, protein_g, carbs_g, fat_g, fibre_g, calcium_mg, iron_mg, vitamin_a_mcg, vitamin_c_mg,
        estimated_cost_inr, allergen_tags, age_min_months, source_name, source_url, dataset_version, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(b.name).trim(),
      String(b.local_name || '').trim(),
      String(b.category).trim(),
      String(b.region || 'Pan-Indian').trim(),
      Number(b.reference_qty_g || 100),
      Number(b.calories_kcal),
      Number(b.protein_g),
      Number(b.carbs_g),
      Number(b.fat_g),
      b.fibre_g !== '' && b.fibre_g !== null && b.fibre_g !== undefined ? Number(b.fibre_g) : null,
      b.calcium_mg !== '' && b.calcium_mg !== null && b.calcium_mg !== undefined ? Number(b.calcium_mg) : null,
      b.iron_mg !== '' && b.iron_mg !== null && b.iron_mg !== undefined ? Number(b.iron_mg) : null,
      b.vitamin_a_mcg !== '' && b.vitamin_a_mcg !== null && b.vitamin_a_mcg !== undefined ? Number(b.vitamin_a_mcg) : null,
      b.vitamin_c_mg !== '' && b.vitamin_c_mg !== null && b.vitamin_c_mg !== undefined ? Number(b.vitamin_c_mg) : null,
      Number(b.estimated_cost_inr || 0),
      JSON.stringify(allergens),
      Number(b.age_min_months || 6),
      String(b.source_name || 'Local Worker Custom Entry').trim(),
      String(b.source_url || '').trim(),
      String(b.dataset_version || '1.0').trim(),
      ['verified_reference', 'demonstration_data', 'custom_entry'].includes(b.verification_status)
        ? b.verification_status
        : 'custom_entry'
    );

  recordAudit(req.user!, 'CREATE_FOOD', 'food_item', Number(info.lastInsertRowid), String(b.name));
  const created = db.prepare('SELECT * FROM food_items WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ food: created });
});

router.put('/foods/:id', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM food_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }

  const b = req.body ?? {};
  const allergens = Array.isArray(b.allergen_tags)
    ? b.allergen_tags
    : typeof b.allergen_tags === 'string'
    ? b.allergen_tags
        .split(',')
        .map((s: string) => s.trim().toLowerCase())
        .filter(Boolean)
    : JSON.parse(String(existing.allergen_tags || '[]'));

  db.prepare(
    `UPDATE food_items SET
      name = ?, local_name = ?, category = ?, region = ?, reference_qty_g = ?,
      calories_kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fibre_g = ?,
      calcium_mg = ?, iron_mg = ?, vitamin_a_mcg = ?, vitamin_c_mg = ?,
      estimated_cost_inr = ?, allergen_tags = ?, age_min_months = ?,
      source_name = ?, source_url = ?, dataset_version = ?, verification_status = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.name ? String(b.name).trim() : existing.name,
    b.local_name !== undefined ? String(b.local_name).trim() : existing.local_name,
    b.category ? String(b.category).trim() : existing.category,
    b.region ? String(b.region).trim() : existing.region,
    b.reference_qty_g !== undefined ? Number(b.reference_qty_g) : existing.reference_qty_g,
    b.calories_kcal !== undefined ? Number(b.calories_kcal) : existing.calories_kcal,
    b.protein_g !== undefined ? Number(b.protein_g) : existing.protein_g,
    b.carbs_g !== undefined ? Number(b.carbs_g) : existing.carbs_g,
    b.fat_g !== undefined ? Number(b.fat_g) : existing.fat_g,
    b.fibre_g !== undefined ? (b.fibre_g === '' || b.fibre_g === null ? null : Number(b.fibre_g)) : existing.fibre_g,
    b.calcium_mg !== undefined ? (b.calcium_mg === '' || b.calcium_mg === null ? null : Number(b.calcium_mg)) : existing.calcium_mg,
    b.iron_mg !== undefined ? (b.iron_mg === '' || b.iron_mg === null ? null : Number(b.iron_mg)) : existing.iron_mg,
    b.vitamin_a_mcg !== undefined ? (b.vitamin_a_mcg === '' || b.vitamin_a_mcg === null ? null : Number(b.vitamin_a_mcg)) : existing.vitamin_a_mcg,
    b.vitamin_c_mg !== undefined ? (b.vitamin_c_mg === '' || b.vitamin_c_mg === null ? null : Number(b.vitamin_c_mg)) : existing.vitamin_c_mg,
    b.estimated_cost_inr !== undefined ? Number(b.estimated_cost_inr) : existing.estimated_cost_inr,
    JSON.stringify(allergens),
    b.age_min_months !== undefined ? Number(b.age_min_months) : existing.age_min_months,
    b.source_name !== undefined ? String(b.source_name).trim() : existing.source_name,
    b.source_url !== undefined ? String(b.source_url).trim() : existing.source_url,
    b.dataset_version !== undefined ? String(b.dataset_version).trim() : existing.dataset_version,
    ['verified_reference', 'demonstration_data', 'custom_entry'].includes(b.verification_status)
      ? b.verification_status
      : existing.verification_status,
    id
  );

  // Recalculate recipes that depend on this food item
  const linkedRecipes = db
    .prepare('SELECT DISTINCT recipe_id FROM recipe_ingredients WHERE food_item_id = ?')
    .all(id) as Array<{ recipe_id: number }>;
  for (const lr of linkedRecipes) {
    recalculateRecipeNutrition(lr.recipe_id);
  }

  recordAudit(req.user!, 'UPDATE_FOOD', 'food_item', id, 'Updated food composition');
  const updated = db.prepare('SELECT * FROM food_items WHERE id = ?').get(id);
  res.json({ food: updated });
});

router.delete('/foods/:id', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const inUse = db.prepare('SELECT COUNT(*) as cnt FROM recipe_ingredients WHERE food_item_id = ?').get(id) as {
    cnt: number;
  };
  if (inUse.cnt > 0) {
    res.status(409).json({
      error: `Cannot delete food item because it is used in ${inUse.cnt} recipe(s). Remove it from those recipes first.`,
    });
    return;
  }
  db.prepare('DELETE FROM food_items WHERE id = ?').run(id);
  recordAudit(req.user!, 'DELETE_FOOD', 'food_item', id, 'Deleted food item');
  res.json({ message: 'Food item deleted.' });
});

router.post(
  '/foods/import/preview',
  requireAuth,
  requireRole('admin', 'worker'),
  upload.single('file'),
  (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please upload a .csv, .xlsx, or .xls dataset file.' });
      return;
    }

    try {
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        res.status(400).json({ error: 'Uploaded spreadsheet contains no sheets.' });
        return;
      }
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], { defval: '' });
      if (rawRows.length === 0) {
        res.status(400).json({ error: 'Uploaded file has no data rows.' });
        return;
      }

      const requiredCols = ['name', 'category', 'calories_kcal', 'protein_g', 'carbs_g', 'fat_g'];
      const headers = Object.keys(rawRows[0]).map((h) => h.trim().toLowerCase());
      const missingCols = requiredCols.filter((c) => !headers.includes(c));
      if (missingCols.length > 0) {
        res.status(400).json({
          error: `Missing required columns: ${missingCols.join(', ')}. Download the sample CSV template to verify column names.`,
        });
        return;
      }

      const validRows: Array<Record<string, unknown>> = [];
      const rowErrors: Array<{ row_number: number; message: string }> = [];

      rawRows.forEach((raw, idx) => {
        const normalized: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(raw)) {
          normalized[k.trim().toLowerCase()] = v;
        }

        const name = String(normalized.name || '').trim();
        const category = String(normalized.category || '').trim();
        const cal = Number(normalized.calories_kcal);
        const prot = Number(normalized.protein_g);
        const carbs = Number(normalized.carbs_g);
        const fat = Number(normalized.fat_g);

        if (!name || !category) {
          rowErrors.push({ row_number: idx + 2, message: 'Name and category cannot be empty.' });
          return;
        }
        if ([cal, prot, carbs, fat].some((n) => !Number.isFinite(n) || n < 0)) {
          rowErrors.push({ row_number: idx + 2, message: `Invalid numeric macro value for "${name}".` });
          return;
        }

        const optionalNum = (val: unknown) => {
          if (val === '' || val === null || val === undefined) return null;
          const n = Number(val);
          return Number.isFinite(n) && n >= 0 ? n : null;
        };

        validRows.push({
          name,
          local_name: String(normalized.local_name || '').trim(),
          category,
          region: String(normalized.region || 'Pan-Indian').trim(),
          reference_qty_g: optionalNum(normalized.reference_qty_g) ?? 100,
          calories_kcal: cal,
          protein_g: prot,
          carbs_g: carbs,
          fat_g: fat,
          fibre_g: optionalNum(normalized.fibre_g),
          calcium_mg: optionalNum(normalized.calcium_mg),
          iron_mg: optionalNum(normalized.iron_mg),
          vitamin_a_mcg: optionalNum(normalized.vitamin_a_mcg),
          vitamin_c_mg: optionalNum(normalized.vitamin_c_mg),
          estimated_cost_inr: optionalNum(normalized.estimated_cost_inr) ?? 0,
          allergen_tags: String(normalized.allergen_tags || '')
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          age_min_months: optionalNum(normalized.age_min_months) ?? 6,
          source_name: String(normalized.source_name || 'Imported Local Dataset').trim(),
          source_url: String(normalized.source_url || '').trim(),
          dataset_version: String(normalized.dataset_version || '1.0').trim(),
          verification_status: ['verified_reference', 'demonstration_data', 'custom_entry'].includes(
            String(normalized.verification_status || '')
          )
            ? String(normalized.verification_status)
            : 'verified_reference',
        });
      });

      res.json({
        file_name: req.file.originalname,
        total_rows: rawRows.length,
        valid_count: validRows.length,
        error_count: rowErrors.length,
        valid_rows: validRows,
        errors: rowErrors,
      });
    } catch {
      res.status(400).json({ error: 'Could not parse the uploaded file. Ensure it is a valid CSV or Excel workbook.' });
    }
  }
);

router.post('/foods/import/confirm', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const { dataset_name, source_name, source_url, dataset_version, file_name, rows } = req.body ?? {};
  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'No validated rows provided to import.' });
    return;
  }

  const db = getDb();
  const insertStmt = db.prepare(
    `INSERT INTO food_items (
      name, local_name, category, region, reference_qty_g,
      calories_kcal, protein_g, carbs_g, fat_g, fibre_g, calcium_mg, iron_mg, vitamin_a_mcg, vitamin_c_mg,
      estimated_cost_inr, allergen_tags, age_min_months, source_name, source_url, dataset_version, verification_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const tx = db.transaction((items: Array<Record<string, unknown>>) => {
    for (const r of items) {
      insertStmt.run(
        String(r.name),
        String(r.local_name || ''),
        String(r.category),
        String(r.region || 'Pan-Indian'),
        Number(r.reference_qty_g || 100),
        Number(r.calories_kcal),
        Number(r.protein_g),
        Number(r.carbs_g),
        Number(r.fat_g),
        r.fibre_g !== null && r.fibre_g !== undefined ? Number(r.fibre_g) : null,
        r.calcium_mg !== null && r.calcium_mg !== undefined ? Number(r.calcium_mg) : null,
        r.iron_mg !== null && r.iron_mg !== undefined ? Number(r.iron_mg) : null,
        r.vitamin_a_mcg !== null && r.vitamin_a_mcg !== undefined ? Number(r.vitamin_a_mcg) : null,
        r.vitamin_c_mg !== null && r.vitamin_c_mg !== undefined ? Number(r.vitamin_c_mg) : null,
        Number(r.estimated_cost_inr || 0),
        JSON.stringify(Array.isArray(r.allergen_tags) ? r.allergen_tags : []),
        Number(r.age_min_months || 6),
        String(r.source_name || source_name || 'Imported Dataset'),
        String(r.source_url || source_url || ''),
        String(r.dataset_version || dataset_version || '1.0'),
        String(r.verification_status || 'verified_reference')
      );
    }

    db.prepare(
      `INSERT INTO dataset_sources (dataset_name, source_name, source_url, dataset_version, file_name, record_count, verification_status, imported_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      String(dataset_name || file_name || 'Imported Food Dataset'),
      String(source_name || 'Local Dataset Import'),
      String(source_url || ''),
      String(dataset_version || '1.0'),
      String(file_name || 'upload.csv'),
      items.length,
      'verified_reference',
      req.user!.id
    );
  });

  tx(rows);
  recordAudit(req.user!, 'IMPORT_FOOD_DATASET', 'dataset_source', file_name || 'upload', `Imported ${rows.length} rows`);
  res.status(201).json({ imported_count: rows.length, message: `Successfully imported ${rows.length} food records.` });
});

// Recipe Management
router.get('/recipes', requireAuth, (req, res) => {
  const db = getDb();
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();

  let sql = 'SELECT * FROM recipes WHERE 1=1';
  const params: string[] = [];
  if (search) {
    sql += ' AND (lower(title) LIKE lower(?) OR lower(dietary_tags) LIKE lower(?))';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  sql += ' ORDER BY id DESC';

  const recipes = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const enriched = recipes.map((r) => {
    const ingredients = db
      .prepare(
        `SELECT ri.id, ri.food_item_id, ri.quantity_g, ri.unit_label, f.name, f.calories_kcal, f.protein_g, f.estimated_cost_inr
         FROM recipe_ingredients ri
         JOIN food_items f ON f.id = ri.food_item_id
         WHERE ri.recipe_id = ?`
      )
      .all(Number(r.id));
    return {
      ...r,
      dietary_tags: JSON.parse(String(r.dietary_tags || '[]')),
      allergen_tags: JSON.parse(String(r.allergen_tags || '[]')),
      instructions: JSON.parse(String(r.instructions || '[]')),
      ingredients,
    };
  });

  res.json({ recipes: enriched });
});

router.post('/recipes', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  if (!b.title || !b.category || !Array.isArray(b.ingredients) || b.ingredients.length === 0) {
    res.status(400).json({ error: 'Recipe title, category, and at least one ingredient are required.' });
    return;
  }

  const db = getDb();
  const instructionsArr = Array.isArray(b.instructions)
    ? b.instructions.map((s: unknown) => String(s).trim()).filter(Boolean)
    : String(b.instructions || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

  const tagsArr = Array.isArray(b.dietary_tags)
    ? b.dietary_tags
    : String(b.dietary_tags || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

  const info = db
    .prepare(
      `INSERT INTO recipes (title, category, region, age_group_label, age_min_months, servings_count, prep_time_mins, dietary_tags, instructions, is_public, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(b.title).trim(),
      String(b.category).trim(),
      String(b.region || 'Pan-Indian').trim(),
      String(b.age_group_label || '1–6 years').trim(),
      Number(b.age_min_months || 6),
      Number(b.servings_count || 1),
      Number(b.prep_time_mins || 20),
      JSON.stringify(tagsArr),
      JSON.stringify(instructionsArr),
      b.is_public === false ? 0 : 1,
      req.user!.id
    );

  const recipeId = Number(info.lastInsertRowid);
  const ingStmt = db.prepare(
    'INSERT INTO recipe_ingredients (recipe_id, food_item_id, quantity_g, unit_label, notes) VALUES (?, ?, ?, ?, ?)'
  );
  for (const ing of b.ingredients) {
    ingStmt.run(recipeId, Number(ing.food_item_id), Number(ing.quantity_g), String(ing.unit_label || `${ing.quantity_g} g`), '');
  }

  recalculateRecipeNutrition(recipeId);
  recordAudit(req.user!, 'CREATE_RECIPE', 'recipe', recipeId, String(b.title));
  const created = db.prepare('SELECT * FROM recipes WHERE id = ?').get(recipeId);
  res.status(201).json({ recipe: created });
});

router.delete('/recipes/:id', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
  recordAudit(req.user!, 'DELETE_RECIPE', 'recipe', id, 'Deleted recipe');
  res.json({ message: 'Recipe deleted.' });
});

// AI-Assisted Rule-Based Meal Planner
router.post('/meal-plans/generate', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const childId = b.child_id ? Number(b.child_id) : null;
  if (childId && !canAccessChild(req.user!, childId)) {
    res.status(403).json({ error: 'Access denied for this child profile.' });
    return;
  }

  const ageMonths = Number(b.age_months || 24);
  if (!Number.isFinite(ageMonths) || ageMonths < 6 || ageMonths > 72) {
    res.status(400).json({ error: 'Child age must be between 6 and 72 months for Anganwadi meal planning.' });
    return;
  }

  const plan = generateDailyMealPlan({
    child_id: childId,
    age_months: ageMonths,
    dietary_preference: ['vegetarian', 'eggetarian', 'non_vegetarian'].includes(b.dietary_preference)
      ? b.dietary_preference
      : 'vegetarian',
    regional_preference: String(b.regional_preference || 'Pan-Indian'),
    allergies: Array.isArray(b.allergies) ? b.allergies : [],
    available_ingredients: Array.isArray(b.available_ingredients) ? b.available_ingredients : [],
    daily_budget_inr: Number(b.daily_budget_inr || 35),
  });

  res.json(plan);
});

router.post('/meal-plans/regenerate-slot', requireAuth, (req, res) => {
  const b = req.body ?? {};
  const slot = b.meal_slot;
  if (!['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner'].includes(slot)) {
    res.status(400).json({ error: 'Invalid meal slot.' });
    return;
  }
  const excludeIds = Array.isArray(b.exclude_recipe_ids) ? b.exclude_recipe_ids.map(Number) : [];
  const item = generateSlotRecommendation(
    {
      age_months: Number(b.age_months || 24),
      dietary_preference: b.dietary_preference || 'vegetarian',
      regional_preference: String(b.regional_preference || 'Pan-Indian'),
      allergies: Array.isArray(b.allergies) ? b.allergies : [],
      available_ingredients: Array.isArray(b.available_ingredients) ? b.available_ingredients : [],
      daily_budget_inr: Number(b.daily_budget_inr || 35),
    },
    slot,
    excludeIds
  );
  res.json({ item });
});

router.post('/meal-plans/replace-ingredient', requireAuth, (req, res) => {
  const { slot_item, replace_food_item_id, new_food_item_id } = req.body ?? {};
  if (!slot_item || !replace_food_item_id || !new_food_item_id) {
    res.status(400).json({ error: 'Slot item and replacement food item IDs are required.' });
    return;
  }

  const db = getDb();
  const newFood = db.prepare('SELECT * FROM food_items WHERE id = ?').get(Number(new_food_item_id)) as
    | {
        id: number;
        name: string;
        reference_qty_g: number;
        calories_kcal: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fibre_g: number | null;
        calcium_mg: number | null;
        iron_mg: number | null;
        estimated_cost_inr: number;
      }
    | undefined;
  if (!newFood) {
    res.status(404).json({ error: 'Replacement food item not found.' });
    return;
  }

  const updatedIngredients = (slot_item.ingredients as Array<{ food_item_id: number; name: string; quantity_g: number; unit_label: string }>).map(
    (ing) =>
      ing.food_item_id === Number(replace_food_item_id)
        ? {
            food_item_id: newFood.id,
            name: newFood.name,
            quantity_g: ing.quantity_g,
            unit_label: `${ing.quantity_g} g`,
          }
        : ing
  );

  // Recalculate full slot nutrition directly from food_items
  let cal = 0;
  let prot = 0;
  let carbs = 0;
  let fat = 0;
  let cost = 0;
  let calcium: number | null = 0;
  let iron: number | null = 0;
  let fibre: number | null = 0;

  for (const ing of updatedIngredients) {
    const f = db.prepare('SELECT * FROM food_items WHERE id = ?').get(ing.food_item_id) as typeof newFood | undefined;
    if (!f) continue;
    const ratio = ing.quantity_g / (f.reference_qty_g || 100);
    cal += f.calories_kcal * ratio;
    prot += f.protein_g * ratio;
    carbs += f.carbs_g * ratio;
    fat += f.fat_g * ratio;
    cost += f.estimated_cost_inr * ratio;
    if (f.calcium_mg !== null && calcium !== null) calcium += f.calcium_mg * ratio;
    else if (f.calcium_mg === null) calcium = null;
    if (f.iron_mg !== null && iron !== null) iron += f.iron_mg * ratio;
    else if (f.iron_mg === null) iron = null;
    if (f.fibre_g !== null && fibre !== null) fibre += f.fibre_g * ratio;
    else if (f.fibre_g === null) fibre = null;
  }

  res.json({
    item: {
      ...slot_item,
      meal_name: `${slot_item.meal_name} (Custom: +${newFood.name})`,
      ingredients: updatedIngredients,
      calories_kcal: Math.round(cal * 10) / 10,
      protein_g: Math.round(prot * 10) / 10,
      carbs_g: Math.round(carbs * 10) / 10,
      fat_g: Math.round(fat * 10) / 10,
      micronutrients: {
        calcium_mg: calcium !== null ? Math.round(calcium * 10) / 10 : null,
        iron_mg: iron !== null ? Math.round(iron * 10) / 10 : null,
        fibre_g: fibre !== null ? Math.round(fibre * 10) / 10 : null,
      },
      estimated_cost_inr: Math.round(cost * 100) / 100,
    },
  });
});

router.get('/meal-plans', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;

  let sql = `
    SELECT mp.*, c.full_name as child_name, c.child_code
    FROM meal_plans mp
    LEFT JOIN children c ON c.id = mp.child_id
    WHERE 1=1
  `;
  const params: number[] = [];
  if (user.role === 'parent') {
    sql += ` AND mp.child_id IN (SELECT child_id FROM parent_child_links WHERE parent_user_id = ?)`;
    params.push(user.id);
  }
  sql += ' ORDER BY mp.created_at DESC, mp.id DESC';

  const plans = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const withItems = plans.map((p) => {
    const items = db.prepare('SELECT * FROM meal_plan_items WHERE meal_plan_id = ?').all(Number(p.id)) as Array<
      Record<string, unknown>
    >;
    return {
      ...p,
      allergies_excluded: JSON.parse(String(p.allergies_excluded || '[]')),
      items: items.map((it) => ({
        ...it,
        ingredients: JSON.parse(String(it.ingredients_json || '[]')),
        micronutrients: JSON.parse(String(it.micronutrients_json || '{}')),
      })),
    };
  });

  res.json({ meal_plans: withItems });
});

router.post('/meal-plans', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  if (!b.plan_title || !Array.isArray(b.items) || b.items.length === 0) {
    res.status(400).json({ error: 'Plan title and meal items are required.' });
    return;
  }

  const db = getDb();
  const totals = b.totals ?? {};
  const info = db
    .prepare(
      `INSERT INTO meal_plans (
        child_id, plan_title, target_age_months, dietary_preference, regional_preference,
        allergies_excluded, daily_budget_inr, total_estimated_cost_inr,
        total_calories_kcal, total_protein_g, total_carbs_g, total_fat_g, total_calcium_mg, total_iron_mg,
        nutrition_target_note, engine_notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      b.child_id ? Number(b.child_id) : null,
      String(b.plan_title).trim(),
      Number(b.target_age_months || 24),
      String(b.dietary_preference || 'vegetarian'),
      String(b.regional_preference || 'Pan-Indian'),
      JSON.stringify(Array.isArray(b.allergies_excluded) ? b.allergies_excluded : []),
      Number(b.daily_budget_inr || 35),
      Number(totals.estimated_cost_inr || 0),
      Number(totals.calories_kcal || 0),
      Number(totals.protein_g || 0),
      Number(totals.carbs_g || 0),
      Number(totals.fat_g || 0),
      totals.calcium_mg ?? null,
      totals.iron_mg ?? null,
      String(b.nutrition_target_note || 'ICMR-NIN age-appropriate general reference guidance.'),
      String(b.engine_notes || 'Rule-based meal plan.'),
      req.user!.id
    );

  const planId = Number(info.lastInsertRowid);
  const itemStmt = db.prepare(
    `INSERT INTO meal_plan_items (
      meal_plan_id, meal_slot, meal_name, recipe_id, ingredients_json, portion_info,
      calories_kcal, protein_g, carbs_g, fat_g, micronutrients_json, missing_nutrients_note, estimated_cost_inr, instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const it of b.items) {
    itemStmt.run(
      planId,
      it.meal_slot,
      it.meal_name,
      it.recipe_id ?? null,
      JSON.stringify(it.ingredients || []),
      it.portion_info || '',
      Number(it.calories_kcal || 0),
      Number(it.protein_g || 0),
      Number(it.carbs_g || 0),
      Number(it.fat_g || 0),
      JSON.stringify(it.micronutrients || {}),
      it.missing_nutrients_note || '',
      Number(it.estimated_cost_inr || 0),
      it.instructions || ''
    );
  }

  if (b.child_id) {
    const parents = db
      .prepare('SELECT parent_user_id FROM parent_child_links WHERE child_id = ?')
      .all(Number(b.child_id)) as Array<{ parent_user_id: number }>;
    for (const p of parents) {
      db.prepare(
        `INSERT INTO notifications (user_id, child_id, category, title, message)
         VALUES (?, ?, 'parent_update', ?, ?)`
      ).run(
        p.parent_user_id,
        Number(b.child_id),
        'New Indian Meal Plan Shared',
        `A daily meal plan "${b.plan_title}" has been prepared by your Anganwadi worker.`
      );
    }
  }

  recordAudit(req.user!, 'SAVE_MEAL_PLAN', 'meal_plan', planId, String(b.plan_title));
  res.status(201).json({ id: planId, message: 'Meal plan saved successfully.' });
});

router.delete('/meal-plans/:id', requireAuth, requireRole('admin', 'worker'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare('DELETE FROM meal_plans WHERE id = ?').run(id);
  recordAudit(req.user!, 'DELETE_MEAL_PLAN', 'meal_plan', id, 'Deleted meal plan');
  res.json({ message: 'Meal plan deleted.' });
});

export default router;
