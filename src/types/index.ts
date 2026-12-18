export type UserRole = 'admin' | 'worker' | 'parent';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  centre_id: number | null;
  centre_name?: string | null;
  centre_code?: string | null;
  is_active?: number;
  created_at?: string;
}

export interface Centre {
  id: number;
  code: string;
  name: string;
  district: string;
  state: string;
  village_ward: string;
  address: string;
  capacity: number;
  contact_phone: string;
  worker_in_charge: string;
  enrolled_children?: number;
}

export interface ChildProfile {
  id: number;
  child_code: string;
  full_name: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  parent_name: string;
  parent_phone: string;
  village_address: string;
  centre_id: number;
  centre_name?: string;
  centre_code?: string;
  district?: string;
  state?: string;
  registration_date: string;
  dietary_preference: 'vegetarian' | 'eggetarian' | 'non_vegetarian';
  allergies: string[];
  notes: string;
  age_months: number;
  latest_weight_kg?: number | null;
  latest_height_cm?: number | null;
  latest_measurement_date?: string | null;
  latest_wfa_status?: string | null;
  latest_requires_follow_up?: number | null;
}

export interface GrowthRecord {
  id: number;
  child_id: number;
  child_name?: string;
  child_code?: string;
  measurement_date: string;
  age_months: number;
  weight_kg: number;
  height_cm: number;
  measurement_method: 'recumbent_length' | 'standing_height';
  wfa_zscore: number | null;
  hfa_zscore: number | null;
  wfh_zscore: number | null;
  bmi: number | null;
  bmi_zscore: number | null;
  wfa_status: string;
  hfa_status: string;
  wfh_status: string;
  screening_summary: string;
  reference_standard_note: string;
  requires_follow_up: number;
  notes: string;
}

export interface FoodItem {
  id: number;
  name: string;
  local_name: string;
  category: string;
  region: string;
  reference_qty_g: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number | null;
  calcium_mg: number | null;
  iron_mg: number | null;
  vitamin_a_mcg: number | null;
  vitamin_c_mg: number | null;
  estimated_cost_inr: number;
  allergen_tags: string;
  age_min_months: number;
  source_name: string;
  source_url: string;
  dataset_version: string;
  verification_status: 'verified_reference' | 'demonstration_data' | 'custom_entry';
}

export interface RecipeIngredient {
  id?: number;
  food_item_id: number;
  quantity_g: number;
  unit_label: string;
  name?: string;
  local_name?: string;
}

export interface Recipe {
  id: number;
  title: string;
  category: string;
  region: string;
  age_group_label: string;
  age_min_months: number;
  serving_size_g: number;
  servings_count: number;
  prep_time_mins: number;
  dietary_tags: string[];
  allergen_tags: string[];
  instructions: string[];
  image_path: string;
  total_calories_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_fibre_g: number | null;
  total_calcium_mg: number | null;
  total_iron_mg: number | null;
  estimated_cost_inr: number;
  ingredients: RecipeIngredient[];
}

export interface MealPlanSlotItem {
  meal_slot: 'breakfast' | 'morning_snack' | 'lunch' | 'evening_snack' | 'dinner';
  meal_name: string;
  recipe_id: number | null;
  ingredients: Array<{ food_item_id: number; name: string; quantity_g: number; unit_label: string }>;
  portion_info: string;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  micronutrients: {
    calcium_mg: number | null;
    iron_mg: number | null;
    fibre_g: number | null;
  };
  missing_nutrients_note: string;
  estimated_cost_inr: number;
  instructions: string;
  score_explanation?: string;
}

export interface SavedMealPlan {
  id: number;
  child_id: number | null;
  child_name?: string | null;
  child_code?: string | null;
  plan_title: string;
  target_age_months: number;
  dietary_preference: string;
  regional_preference: string;
  allergies_excluded: string[];
  daily_budget_inr: number;
  total_estimated_cost_inr: number;
  total_calories_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_calcium_mg: number | null;
  total_iron_mg: number | null;
  nutrition_target_note: string;
  engine_notes: string;
  created_at: string;
  items: MealPlanSlotItem[];
}

export interface FollowUpItem {
  id: number;
  child_id: number;
  child_name?: string;
  child_code?: string;
  centre_name?: string;
  reason: string;
  priority: 'routine' | 'priority' | 'urgent_referral';
  due_date: string;
  status: 'pending' | 'scheduled' | 'completed' | 'dismissed';
  resolution_notes: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  child_id: number | null;
  child_name?: string | null;
  child_code?: string | null;
  category: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export interface MealDistribution {
  id: number;
  distribution_date: string;
  centre_id: number;
  centre_name?: string;
  child_id: number;
  child_name?: string;
  child_code?: string;
  meal_type: string;
  menu_item: string;
  quantity_served: string;
  attendance_status: string;
  notes: string;
}
