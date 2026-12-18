import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DATASETS_DIR = path.resolve(DATA_DIR, 'datasets');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
export const DB_PATH = path.resolve(DATA_DIR, 'anganwadi.db');

export function ensureDataDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(DATASETS_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!dbInstance) {
    ensureDataDirs();
    dbInstance = new Database(DB_PATH);
    dbInstance.pragma('foreign_keys = ON');
    dbInstance.pragma('journal_mode = WAL');
  }
  return dbInstance;
}

export function resetDbConnection() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
  return getDb();
}

export function initSchema(db: Database.Database = getDb()) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS anganwadi_centres (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      village_ward TEXT NOT NULL,
      address TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 40,
      contact_phone TEXT,
      worker_in_charge TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'worker', 'parent')),
      centre_id INTEGER REFERENCES anganwadi_centres(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS children (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      child_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
      parent_name TEXT NOT NULL,
      parent_phone TEXT NOT NULL,
      village_address TEXT NOT NULL,
      centre_id INTEGER NOT NULL REFERENCES anganwadi_centres(id) ON DELETE RESTRICT,
      registration_date TEXT NOT NULL,
      dietary_preference TEXT NOT NULL DEFAULT 'vegetarian' CHECK (dietary_preference IN ('vegetarian', 'eggetarian', 'non_vegetarian')),
      allergies TEXT NOT NULL DEFAULT '[]',
      notes TEXT DEFAULT '',
      consent_recorded INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS parent_child_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL DEFAULT 'Parent / Guardian',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(parent_user_id, child_id)
    );

    CREATE TABLE IF NOT EXISTS growth_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
      measurement_date TEXT NOT NULL,
      age_months REAL NOT NULL,
      weight_kg REAL NOT NULL CHECK (weight_kg > 0 AND weight_kg < 60),
      height_cm REAL NOT NULL CHECK (height_cm > 30 AND height_cm < 160),
      measurement_method TEXT NOT NULL CHECK (measurement_method IN ('recumbent_length', 'standing_height')),
      wfa_zscore REAL,
      hfa_zscore REAL,
      wfh_zscore REAL,
      bmi REAL,
      bmi_zscore REAL,
      wfa_status TEXT,
      hfa_status TEXT,
      wfh_status TEXT,
      screening_summary TEXT NOT NULL,
      reference_standard_note TEXT NOT NULL,
      requires_follow_up INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS nutrition_assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
      growth_record_id INTEGER REFERENCES growth_records(id) ON DELETE SET NULL,
      assessment_date TEXT NOT NULL,
      dietary_notes TEXT DEFAULT '',
      recorded_intake_summary TEXT DEFAULT '{}',
      estimated_calories_kcal REAL,
      estimated_protein_g REAL,
      potential_gaps TEXT NOT NULL DEFAULT '[]',
      recommended_food_groups TEXT NOT NULL DEFAULT '[]',
      follow_up_suggestions TEXT DEFAULT '',
      data_basis_note TEXT NOT NULL,
      assessed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS food_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      local_name TEXT DEFAULT '',
      category TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'Pan-Indian',
      reference_qty_g REAL NOT NULL DEFAULT 100,
      calories_kcal REAL NOT NULL,
      protein_g REAL NOT NULL,
      carbs_g REAL NOT NULL,
      fat_g REAL NOT NULL,
      fibre_g REAL,
      calcium_mg REAL,
      iron_mg REAL,
      vitamin_a_mcg REAL,
      vitamin_c_mg REAL,
      estimated_cost_inr REAL NOT NULL DEFAULT 0,
      allergen_tags TEXT NOT NULL DEFAULT '[]',
      age_min_months INTEGER NOT NULL DEFAULT 6,
      source_name TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      dataset_version TEXT NOT NULL DEFAULT '1.0',
      verification_status TEXT NOT NULL DEFAULT 'demonstration_data' CHECK (verification_status IN ('verified_reference', 'demonstration_data', 'custom_entry')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'Pan-Indian',
      age_group_label TEXT NOT NULL DEFAULT '1–6 years',
      age_min_months INTEGER NOT NULL DEFAULT 6,
      serving_size_g REAL NOT NULL DEFAULT 150,
      servings_count INTEGER NOT NULL DEFAULT 1,
      prep_time_mins INTEGER NOT NULL DEFAULT 20,
      dietary_tags TEXT NOT NULL DEFAULT '[]',
      allergen_tags TEXT NOT NULL DEFAULT '[]',
      instructions TEXT NOT NULL DEFAULT '[]',
      image_path TEXT DEFAULT '',
      total_calories_kcal REAL NOT NULL DEFAULT 0,
      total_protein_g REAL NOT NULL DEFAULT 0,
      total_carbs_g REAL NOT NULL DEFAULT 0,
      total_fat_g REAL NOT NULL DEFAULT 0,
      total_fibre_g REAL,
      total_calcium_mg REAL,
      total_iron_mg REAL,
      estimated_cost_inr REAL NOT NULL DEFAULT 0,
      is_public INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      food_item_id INTEGER NOT NULL REFERENCES food_items(id) ON DELETE RESTRICT,
      quantity_g REAL NOT NULL CHECK (quantity_g > 0),
      unit_label TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS meal_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      child_id INTEGER REFERENCES children(id) ON DELETE CASCADE,
      plan_title TEXT NOT NULL,
      target_age_months INTEGER NOT NULL,
      dietary_preference TEXT NOT NULL,
      regional_preference TEXT NOT NULL,
      allergies_excluded TEXT NOT NULL DEFAULT '[]',
      daily_budget_inr REAL NOT NULL,
      total_estimated_cost_inr REAL NOT NULL,
      total_calories_kcal REAL NOT NULL,
      total_protein_g REAL NOT NULL,
      total_carbs_g REAL NOT NULL,
      total_fat_g REAL NOT NULL,
      total_calcium_mg REAL,
      total_iron_mg REAL,
      nutrition_target_note TEXT NOT NULL,
      engine_notes TEXT NOT NULL,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meal_plan_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meal_plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
      meal_slot TEXT NOT NULL CHECK (meal_slot IN ('breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner')),
      meal_name TEXT NOT NULL,
      recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
      ingredients_json TEXT NOT NULL DEFAULT '[]',
      portion_info TEXT NOT NULL,
      calories_kcal REAL NOT NULL,
      protein_g REAL NOT NULL,
      carbs_g REAL NOT NULL,
      fat_g REAL NOT NULL,
      micronutrients_json TEXT NOT NULL DEFAULT '{}',
      missing_nutrients_note TEXT DEFAULT '',
      estimated_cost_inr REAL NOT NULL,
      instructions TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_distributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      distribution_date TEXT NOT NULL,
      centre_id INTEGER NOT NULL REFERENCES anganwadi_centres(id) ON DELETE CASCADE,
      child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
      meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'morning_snack', 'lunch', 'evening_snack', 'take_home_ration')),
      menu_item TEXT NOT NULL,
      quantity_served TEXT NOT NULL,
      attendance_status TEXT NOT NULL DEFAULT 'present' CHECK (attendance_status IN ('present', 'absent', 'take_home')),
      notes TEXT DEFAULT '',
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS follow_ups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
      growth_record_id INTEGER REFERENCES growth_records(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'routine' CHECK (priority IN ('routine', 'priority', 'urgent_referral')),
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'completed', 'dismissed')),
      resolution_notes TEXT DEFAULT '',
      assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      child_id INTEGER REFERENCES children(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK (category IN ('measurement_due', 'missed_measurement', 'follow_up_alert', 'meal_reminder', 'parent_update', 'system')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dataset_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dataset_name TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      dataset_version TEXT NOT NULL,
      file_name TEXT DEFAULT '',
      record_count INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'demonstration_data',
      imported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      imported_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role_or_affiliation TEXT DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'received',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_children_centre ON children(centre_id);
    CREATE INDEX IF NOT EXISTS idx_children_code ON children(child_code);
    CREATE INDEX IF NOT EXISTS idx_growth_child_date ON growth_records(child_id, measurement_date);
    CREATE INDEX IF NOT EXISTS idx_meal_dist_date_centre ON meal_distributions(distribution_date, centre_id);
    CREATE INDEX IF NOT EXISTS idx_follow_ups_status ON follow_ups(status, due_date);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_food_items_category ON food_items(category);
  `);
}

export { DATA_DIR, DATASETS_DIR, BACKUPS_DIR };
