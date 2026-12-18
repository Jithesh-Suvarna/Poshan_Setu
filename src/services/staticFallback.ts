import { calculateAgeMonths, evaluateGrowth, getWhoMedianSeries } from '../../server/services/whoGrowth.ts';
import * as XLSX from 'xlsx';
import type { ApiError } from './api.ts';

// Pure-TypeScript SHA-256 over UTF-8 so demo credential verification works offline without plaintext passwords in JS
function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (n: number, b: number) => (n >>> b) | (n << (32 - b));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

function hashStaticPassword(password: string): string {
  return sha256Hex('sans-static-v1:' + password);
}

const STORAGE_KEY = 'sans_static_store_v1';

interface StaticUser {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: 'admin' | 'worker' | 'parent';
  centre_id: number | null;
  is_active: number;
  created_at: string;
}

interface StaticCentre {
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
  is_active: number;
}

interface StaticChild {
  id: number;
  child_code: string;
  full_name: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  parent_name: string;
  parent_phone: string;
  village_address: string;
  centre_id: number;
  registration_date: string;
  dietary_preference: 'vegetarian' | 'eggetarian' | 'non_vegetarian';
  allergies: string[];
  notes: string;
  is_active: number;
}

interface StaticGrowth {
  id: number;
  child_id: number;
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

interface StaticFollowUp {
  id: number;
  child_id: number;
  growth_record_id: number | null;
  reason: string;
  priority: 'routine' | 'priority' | 'urgent_referral';
  due_date: string;
  status: 'pending' | 'scheduled' | 'completed' | 'dismissed';
  resolution_notes: string;
}

interface StaticFood {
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

interface StaticRecipe {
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
  is_public: number;
  total_calories_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_fibre_g: number | null;
  total_calcium_mg: number | null;
  total_iron_mg: number | null;
  estimated_cost_inr: number;
  ingredients: Array<{ food_item_id: number; quantity_g: number; unit_label: string; name?: string; local_name?: string }>;
}

interface StaticStore {
  centres: StaticCentre[];
  users: StaticUser[];
  children: StaticChild[];
  parent_child_links: Array<{ id: number; parent_user_id: number; child_id: number; relationship_type: string }>;
  growth_records: StaticGrowth[];
  follow_ups: StaticFollowUp[];
  nutrition_assessments: Array<{
    id: number;
    child_id: number;
    assessment_date: string;
    dietary_notes: string;
    estimated_calories_kcal: number | null;
    estimated_protein_g: number | null;
    potential_gaps: string;
    recommended_food_groups: string;
    follow_up_suggestions: string;
    data_basis_note: string;
  }>;
  foods: StaticFood[];
  recipes: StaticRecipe[];
  meal_plans: Array<Record<string, unknown>>;
  meal_distributions: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  datasets: Array<Record<string, unknown>>;
  settings: Array<{ key: string; value: string; description: string }>;
  audit_logs: Array<Record<string, unknown>>;
  contact_feedback: Array<Record<string, unknown>>;
}

function getAgeNutritionReference(ageMonths: number) {
  if (ageMonths < 12) {
    return {
      age_bracket: '6–11 months (Complementary feeding alongside breastmilk)',
      energy_kcal: 650,
      protein_g: 11,
      calcium_mg: 300,
      iron_mg: 3,
      portion_scale: 0.5,
      texture_guidance:
        ageMonths < 9
          ? 'Smooth mashed, thick porridge, or pureed semi-solid textures only.'
          : 'Finely chopped, soft mashed family foods and soft finger foods.',
      safety_rules: [
        'Continue frequent breastfeeding on demand.',
        'Strictly avoid honey under 12 months of age.',
        'Avoid whole nuts, hard raw vegetable chunks, and choking hazards.',
        'Avoid added salt and refined sugar in infant complementary feeds.',
      ],
      source_note: 'General complementary feeding guidance (ICMR-NIN 2020 / WHO IYCF reference range).',
    };
  }
  if (ageMonths < 36) {
    return {
      age_bracket: '1–3 years (Toddler)',
      energy_kcal: 1110,
      protein_g: 12.5,
      calcium_mg: 500,
      iron_mg: 8,
      portion_scale: 0.75,
      texture_guidance: 'Soft cooked family meals, well-mashed dals, soft rotis soaked in dal/milk, and bite-sized fruit.',
      safety_rules: [
        'Crush or finely powder groundnuts/nuts before mixing into porridge or laddu.',
        'Include 1–2 teaspoons of ghee or healthy cooking oil daily for energy density.',
        'Serve freshly prepared warm meals within 2 hours of cooking.',
      ],
      source_note: 'ICMR-NIN (2020) general reference range for 1–3 year Indian children.',
    };
  }
  return {
    age_bracket: '4–6 years (Preschool)',
    energy_kcal: 1360,
    protein_g: 16,
    calcium_mg: 550,
    iron_mg: 11,
    portion_scale: 1.0,
    texture_guidance: 'Full varied Indian family meals with whole grains, pulses, greens, dairy, and seasonal fruits.',
    safety_rules: [
      'Wash hands with soap before handling and eating food.',
      'Pair iron-rich plant foods (palak, ragi, dal) with Vitamin C (amla, lemon, guava) to aid absorption.',
      'Ensure clean boiled or filtered drinking water throughout the day.',
    ],
    source_note: 'ICMR-NIN (2020) general reference range for 4–6 year Indian children.',
  };
}

function computeRecipeMacros(recipe: StaticRecipe, foods: StaticFood[]): StaticRecipe {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let cost = 0;
  let fibreSum = 0;
  let fibreHas = false;
  let calciumSum = 0;
  let calciumHas = false;
  let ironSum = 0;
  let ironHas = false;
  let totalWeight = 0;
  const allergenSet = new Set<string>();

  const enrichedIngs = recipe.ingredients.map((ing) => {
    const f = foods.find((item) => item.id === ing.food_item_id);
    if (!f) return ing;
    const ratio = ing.quantity_g / (f.reference_qty_g || 100);
    totalWeight += ing.quantity_g;
    calories += f.calories_kcal * ratio;
    protein += f.protein_g * ratio;
    carbs += f.carbs_g * ratio;
    fat += f.fat_g * ratio;
    cost += f.estimated_cost_inr * ratio;
    if (f.fibre_g !== null) {
      fibreSum += f.fibre_g * ratio;
      fibreHas = true;
    }
    if (f.calcium_mg !== null) {
      calciumSum += f.calcium_mg * ratio;
      calciumHas = true;
    }
    if (f.iron_mg !== null) {
      ironSum += f.iron_mg * ratio;
      ironHas = true;
    }
    try {
      (JSON.parse(f.allergen_tags || '[]') as string[]).forEach((t) => allergenSet.add(t.toLowerCase()));
    } catch {
      // ignore
    }
    return { ...ing, name: f.name, local_name: f.local_name };
  });

  return {
    ...recipe,
    ingredients: enrichedIngs,
    serving_size_g: Math.round(totalWeight),
    allergen_tags: [...allergenSet],
    total_calories_kcal: Math.round(calories * 10) / 10,
    total_protein_g: Math.round(protein * 10) / 10,
    total_carbs_g: Math.round(carbs * 10) / 10,
    total_fat_g: Math.round(fat * 10) / 10,
    total_fibre_g: fibreHas ? Math.round(fibreSum * 10) / 10 : null,
    total_calcium_mg: calciumHas ? Math.round(calciumSum * 10) / 10 : null,
    total_iron_mg: ironHas ? Math.round(ironSum * 10) / 10 : null,
    estimated_cost_inr: Math.round(cost * 100) / 100,
  };
}

function createInitialStore(): StaticStore {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const centres: StaticCentre[] = [
    {
      id: 1,
      code: 'AWC-KA-014',
      name: 'Nandini Anganwadi Centre',
      district: 'Mysuru',
      state: 'Karnataka',
      village_ward: 'Hootagalli Ward 4',
      address: 'Near Government Primary School, Hootagalli, Mysuru 570018',
      capacity: 45,
      contact_phone: '9845011223',
      worker_in_charge: 'Kavitha Rao',
      is_active: 1,
    },
    {
      id: 2,
      code: 'AWC-MH-027',
      name: 'Savitribai Phule Balwadi Kendra',
      district: 'Pune',
      state: 'Maharashtra',
      village_ward: 'Kothrud Sector B',
      address: 'Lane 3, Mahatma Society Road, Kothrud, Pune 411038',
      capacity: 40,
      contact_phone: '9822044556',
      worker_in_charge: 'Sunita Deshmukh',
      is_active: 1,
    },
    {
      id: 3,
      code: 'AWC-UP-009',
      name: 'Arogya Sishu Kendra',
      district: 'Varanasi',
      state: 'Uttar Pradesh',
      village_ward: 'Sarnath Block 2',
      address: 'Panchayat Bhavan Compound, Sarnath, Varanasi 221007',
      capacity: 50,
      contact_phone: '9415077889',
      worker_in_charge: 'Meena Kumari',
      is_active: 1,
    },
  ];

  // Hashed SHA-256 digests matching seeded demo accounts (zero plaintext passwords stored)
  const users: StaticUser[] = [
    {
      id: 1,
      full_name: 'Dr. Ananya Sharma',
      email: 'admin@anganwadi.local',
      phone: '9800000001',
      password_hash: 'fafdc2bdaab2ba8acefc481bd60c64bab51d68ef4a9673a76302902785890bb0',
      role: 'admin',
      centre_id: null,
      is_active: 1,
      created_at: now,
    },
    {
      id: 2,
      full_name: 'Kavitha Rao',
      email: 'worker@anganwadi.local',
      phone: '9845011223',
      password_hash: '39a69e8149bf7d00b932fc617f8d12175e54766588784cbacc9db2e3c2e5e531',
      role: 'worker',
      centre_id: 1,
      is_active: 1,
      created_at: now,
    },
    {
      id: 3,
      full_name: 'Sunita Deshmukh',
      email: 'worker2@anganwadi.local',
      phone: '9822044556',
      password_hash: '39a69e8149bf7d00b932fc617f8d12175e54766588784cbacc9db2e3c2e5e531',
      role: 'worker',
      centre_id: 2,
      is_active: 1,
      created_at: now,
    },
    {
      id: 4,
      full_name: 'Lakshmi Devi',
      email: 'parent@anganwadi.local',
      phone: '9900112233',
      password_hash: 'f48b3e39f6440f685f142e45df404039282aa2892c5dca4d044be47010dd949a',
      role: 'parent',
      centre_id: 1,
      is_active: 1,
      created_at: now,
    },
  ];

  const rawFoods: Array<[string, string, string, string, number, number, number, number, number, number | null, number | null, number | null, number | null, number | null, number, string[], number, string, string, string, 'verified_reference' | 'demonstration_data' | 'custom_entry']> = [
    ['Finger Millet (Ragi Flour)', 'Ragi / Nachni', 'Cereals & Millets', 'South India', 100, 320, 7.2, 66.8, 1.9, 11.2, 364, 4.6, 0, 0, 7.5, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Parboiled Rice', 'Ukdha Chawal / Kusubalakki', 'Cereals & Millets', 'Pan-Indian', 100, 351, 7.8, 77.2, 0.5, 3.7, 8, 0.7, 0, 0, 5.0, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Whole Wheat Flour (Atta)', 'Gehu Atta', 'Cereals & Millets', 'North India', 100, 320, 10.6, 64.2, 1.5, 11.4, 31, 4.1, 0, 0, 4.5, ['gluten', 'wheat'], 8, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Flattened Rice (Poha)', 'Avalakki / Chivda', 'Cereals & Millets', 'West India', 100, 346, 6.6, 77.3, 1.2, 2.1, 20, 6.0, 0, 0, 6.0, [], 8, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Semolina (Suji / Rava)', 'Rava / Sooji', 'Cereals & Millets', 'Pan-Indian', 100, 348, 10.4, 74.8, 0.8, 2.5, 16, 1.6, 0, 0, 5.5, ['gluten', 'wheat'], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Yellow Moong Dal (Split)', 'Moong Dal / Hesaru Bele', 'Pulses & Legumes', 'Pan-Indian', 100, 325, 23.9, 52.6, 1.4, 9.4, 43, 3.9, 10, 0, 13.0, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Toor Dal (Red Gram)', 'Arhar / Togari Bele', 'Pulses & Legumes', 'Pan-Indian', 100, 330, 21.7, 55.2, 1.6, 9.1, 71, 3.9, 18, 0, 15.0, [], 7, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Bengal Gram Flour (Besan)', 'Besan / Kadale Hittu', 'Pulses & Legumes', 'Pan-Indian', 100, 355, 20.8, 54.0, 5.6, 10.2, 45, 5.1, 15, 0, 11.0, [], 9, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Sprouted Green Gram', 'Ankurit Moong', 'Pulses & Legumes', 'Pan-Indian', 100, 95, 7.6, 14.5, 0.4, 4.1, 25, 1.9, 4, 14, 10.0, [], 10, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Spinach (Palak)', 'Palak', 'Leafy & Other Vegetables', 'Pan-Indian', 100, 24, 2.1, 2.1, 0.6, 2.4, 82, 2.9, 280, 30, 5.0, [], 7, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Drumstick Leaves (Moringa)', 'Nugge Soppu / Sahjan Patta', 'Leafy & Other Vegetables', 'South India', 100, 67, 6.4, 5.6, 1.6, 8.2, 314, 4.5, 378, 108, 4.0, [], 8, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Carrot', 'Gajar', 'Leafy & Other Vegetables', 'Pan-Indian', 100, 33, 0.9, 5.6, 0.5, 4.2, 35, 0.6, 450, 6, 6.0, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Yellow Pumpkin', 'Kaddu / Kumbalakai', 'Leafy & Other Vegetables', 'Pan-Indian', 100, 23, 0.9, 4.0, 0.2, 2.5, 22, 0.4, 220, 9, 4.0, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Sweet Potato', 'Shakarkandi / Genasu', 'Leafy & Other Vegetables', 'Pan-Indian', 100, 109, 1.3, 24.2, 0.3, 3.9, 28, 0.6, 320, 18, 5.5, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Tomato', 'Tamatar', 'Leafy & Other Vegetables', 'Pan-Indian', 100, 19, 0.9, 2.7, 0.4, 1.6, 10, 0.3, 45, 25, 4.5, [], 7, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Ripe Banana', 'Kela / Balehannu', 'Seasonal Fruits', 'Pan-Indian', 100, 110, 1.2, 24.9, 0.3, 2.2, 7, 0.4, 8, 8, 6.0, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Ripe Papaya', 'Papita / Parangihannu', 'Seasonal Fruits', 'Pan-Indian', 100, 24, 0.4, 4.6, 0.2, 2.8, 16, 0.3, 180, 43, 5.5, [], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Guava', 'Amrud / Seebe', 'Seasonal Fruits', 'Pan-Indian', 100, 32, 1.4, 5.1, 0.3, 8.5, 18, 0.3, 35, 214, 7.0, [], 9, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Cow Milk (Whole)', 'Doodh / Haalu', 'Dairy & Protein', 'Pan-Indian', 100, 72, 3.2, 4.9, 4.4, 0, 118, 0.1, 48, 1, 6.5, ['milk', 'dairy'], 12, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Fresh Curd (Dahi)', 'Dahi / Mosaru', 'Dairy & Protein', 'Pan-Indian', 100, 60, 3.1, 3.5, 4.0, 0, 149, 0.2, 35, 1, 8.0, ['milk', 'dairy'], 8, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Paneer (Cottage Cheese)', 'Paneer', 'Dairy & Protein', 'North India', 100, 258, 18.8, 12.4, 14.8, 0, 476, 0.4, 110, 0, 38.0, ['milk', 'dairy'], 10, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Boiled Hen Egg', 'Anda / Motte', 'Dairy & Protein', 'Pan-Indian', 100, 134, 13.3, 0.7, 9.2, 0, 50, 1.8, 155, 0, 14.0, ['egg'], 8, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Roasted Groundnut (Crushed)', 'Moongphali / Shenga', 'Nuts, Seeds & Fats', 'Pan-Indian', 100, 520, 23.6, 17.3, 39.6, 10.4, 54, 3.4, 0, 0, 16.0, ['peanut', 'groundnut'], 12, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Cow Ghee', 'Desi Ghee / Tuppa', 'Nuts, Seeds & Fats', 'Pan-Indian', 100, 900, 0, 0, 99.8, 0, 0, 0, 600, 0, 65.0, ['milk', 'dairy'], 6, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Jaggery (Gud / Bella)', 'Gud / Bella', 'Sweeteners & Condiments', 'Pan-Indian', 100, 353, 1.9, 84.9, 0.2, 0, 107, 4.6, 0, 0, 7.0, [], 12, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Sesame Seeds (Til)', 'Til / Ellu', 'Nuts, Seeds & Fats', 'Pan-Indian', 100, 520, 21.7, 10.8, 43.0, 16.9, 1283, 15.0, 10, 0, 24.0, ['sesame'], 12, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Grated Fresh Coconut', 'Nariyal / Tenginakai', 'Nuts, Seeds & Fats', 'South India', 100, 409, 3.8, 6.3, 41.4, 10.4, 13, 1.5, 0, 2, 12.0, [], 9, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Masoor Dal (Red Lentil)', 'Masoor Dal', 'Pulses & Legumes', 'East India', 100, 322, 24.3, 52.5, 0.7, 10.4, 41, 7.6, 12, 0, 12.5, [], 7, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Roasted Bengal Gram (Sattu)', 'Sattu / Hurigadale', 'Pulses & Legumes', 'East India', 100, 369, 22.4, 58.1, 5.2, 12.0, 58, 9.5, 14, 0, 14.0, [], 10, 'Demo Reference (ICMR-NIN IFCT 2017 aligned)', 'https://www.nin.res.in/ifct.html', '2026.1-demo', 'demonstration_data'],
    ['Soyabean Chunks', 'Soya Bari', 'Pulses & Legumes', 'North India', 100, 345, 52.0, 33.0, 0.5, 13.0, 350, 20.0, null, 0, 16.0, ['soy'], 18, 'Demo Reference (Packaged Food Label Average)', '', '2026.1-demo', 'demonstration_data'],
  ];

  const foods: StaticFood[] = rawFoods.map((f, idx) => ({
    id: idx + 1,
    name: f[0],
    local_name: f[1],
    category: f[2],
    region: f[3],
    reference_qty_g: f[4],
    calories_kcal: f[5],
    protein_g: f[6],
    carbs_g: f[7],
    fat_g: f[8],
    fibre_g: f[9],
    calcium_mg: f[10],
    iron_mg: f[11],
    vitamin_a_mcg: f[12],
    vitamin_c_mg: f[13],
    estimated_cost_inr: f[14],
    allergen_tags: JSON.stringify(f[15]),
    age_min_months: f[16],
    source_name: f[17],
    source_url: f[18],
    dataset_version: f[19],
    verification_status: f[20],
  }));

  const foodIdByName = new Map(foods.map((f) => [f.name, f.id]));
  const mkIng = (name: string, quantity_g: number, unit_label: string) => ({
    food_item_id: foodIdByName.get(name)!,
    quantity_g,
    unit_label,
  });

  const baseRecipes: Array<Omit<StaticRecipe, 'serving_size_g' | 'allergen_tags' | 'total_calories_kcal' | 'total_protein_g' | 'total_carbs_g' | 'total_fat_g' | 'total_fibre_g' | 'total_calcium_mg' | 'total_iron_mg' | 'estimated_cost_inr'>> = [
    {
      id: 1,
      title: 'Ragi Banana Malt Porridge',
      category: 'Breakfast',
      region: 'South India',
      age_group_label: '6 months – 6 years',
      age_min_months: 6,
      servings_count: 1,
      prep_time_mins: 15,
      dietary_tags: ['vegetarian', 'iron_rich', 'calcium_rich'],
      image_path: '/src/assets/images/recipe_ragi_porridge_1796549053402.jpg',
      is_public: 1,
      instructions: [
        'Dry-roast 25 g ragi flour in a clean pan on low flame until aromatic.',
        'Whisk smoothly in 120 ml water without lumps and cook for 5 minutes while stirring.',
        'Remove from heat, mash 50 g ripe banana thoroughly, and fold in 3 g ghee before serving warm.',
      ],
      ingredients: [mkIng('Finger Millet (Ragi Flour)', 25, '2 tbsp'), mkIng('Ripe Banana', 50, '1/2 medium banana'), mkIng('Cow Ghee', 3, '1/2 tsp')],
    },
    {
      id: 2,
      title: 'Moong Dal Vegetable Khichdi with Curd',
      category: 'Main Meal',
      region: 'Pan-Indian',
      age_group_label: '6 months – 6 years',
      age_min_months: 7,
      servings_count: 1,
      prep_time_mins: 25,
      dietary_tags: ['vegetarian', 'protein_rich', 'easy_digest'],
      image_path: '/src/assets/images/recipe_khichdi_bowl_1796549053642.jpg',
      is_public: 1,
      instructions: [
        'Wash 30 g parboiled rice and 20 g yellow moong dal thoroughly.',
        'Pressure cook with finely chopped carrot (25 g), spinach (20 g), and a pinch of turmeric for 4 whistles.',
        'Mash softly according to the child’s age, finish with 4 g ghee, and serve with 40 g fresh curd.',
      ],
      ingredients: [
        mkIng('Parboiled Rice', 30, '2 tbsp'),
        mkIng('Yellow Moong Dal (Split)', 20, '1.5 tbsp'),
        mkIng('Carrot', 25, '2 tbsp diced'),
        mkIng('Spinach (Palak)', 20, 'handful'),
        mkIng('Cow Ghee', 4, '1 tsp'),
        mkIng('Fresh Curd (Dahi)', 40, '3 tbsp'),
      ],
    },
    {
      id: 3,
      title: 'Palak Paneer Soft Roti Meal',
      category: 'Main Meal',
      region: 'North India',
      age_group_label: '1 – 6 years',
      age_min_months: 10,
      servings_count: 1,
      prep_time_mins: 25,
      dietary_tags: ['vegetarian', 'calcium_rich', 'protein_rich'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Blanch and puree 40 g spinach with 15 g tomato and cumin.',
        'Simmer with 30 g crumbled fresh paneer and 3 g ghee for 5 minutes.',
        'Serve warm alongside 1 soft whole wheat chapati (30 g atta) torn into bite-sized pieces.',
      ],
      ingredients: [
        mkIng('Whole Wheat Flour (Atta)', 30, '1 medium roti'),
        mkIng('Spinach (Palak)', 40, '1/2 cup'),
        mkIng('Paneer (Cottage Cheese)', 30, '30 g cubes'),
        mkIng('Tomato', 15, '1/4 small'),
        mkIng('Cow Ghee', 3, '1/2 tsp'),
      ],
    },
    {
      id: 4,
      title: 'Vegetable Poha with Crushed Groundnut',
      category: 'Breakfast',
      region: 'West India',
      age_group_label: '1 – 6 years',
      age_min_months: 12,
      servings_count: 1,
      prep_time_mins: 15,
      dietary_tags: ['vegetarian', 'iron_rich'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Rinse 35 g thick poha gently and drain excess water.',
        'Sauté finely diced carrot (20 g) with mustard seeds and turmeric in 3 g ghee.',
        'Fold in soaked poha and 10 g finely powdered roasted groundnuts; steam for 2 minutes.',
      ],
      ingredients: [
        mkIng('Flattened Rice (Poha)', 35, '1/3 cup'),
        mkIng('Carrot', 20, '2 tbsp'),
        mkIng('Roasted Groundnut (Crushed)', 10, '1 tbsp crushed'),
        mkIng('Cow Ghee', 3, '1/2 tsp'),
      ],
    },
    {
      id: 5,
      title: 'Masoor Dal Pumpkin Rice Bowl',
      category: 'Main Meal',
      region: 'East India',
      age_group_label: '7 months – 6 years',
      age_min_months: 7,
      servings_count: 1,
      prep_time_mins: 25,
      dietary_tags: ['vegetarian', 'iron_rich', 'vitamin_a_rich'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Simmer 25 g red masoor dal with 35 g diced yellow pumpkin until soft and creamy.',
        'Combine with 35 g well-cooked soft parboiled rice and 3 g ghee.',
        'Lightly mash pumpkin into the dal for natural sweetness and beta-carotene.',
      ],
      ingredients: [
        mkIng('Parboiled Rice', 35, '1/3 cup'),
        mkIng('Masoor Dal (Red Lentil)', 25, '2 tbsp'),
        mkIng('Yellow Pumpkin', 35, '1/3 cup'),
        mkIng('Cow Ghee', 3, '1/2 tsp'),
      ],
    },
    {
      id: 6,
      title: 'Sattu Banana Energy Drink & Mash',
      category: 'Snack & Fruit',
      region: 'East India',
      age_group_label: '1 – 6 years',
      age_min_months: 12,
      servings_count: 1,
      prep_time_mins: 10,
      dietary_tags: ['vegetarian', 'protein_rich', 'no_cook'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Whisk 20 g roasted Bengal gram flour (sattu) with 10 g jaggery and warm water or milk.',
        'Mash 50 g ripe banana separately or serve alongside as a mid-morning energy snack.',
      ],
      ingredients: [
        mkIng('Roasted Bengal Gram (Sattu)', 20, '2 tbsp'),
        mkIng('Ripe Banana', 50, '1/2 banana'),
        mkIng('Jaggery (Gud / Bella)', 10, '2 tsp'),
      ],
    },
    {
      id: 7,
      title: 'Egg & Vegetable Suji Upma',
      category: 'Breakfast',
      region: 'South India',
      age_group_label: '1 – 6 years',
      age_min_months: 10,
      servings_count: 1,
      prep_time_mins: 18,
      dietary_tags: ['eggetarian', 'protein_rich'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Roast 30 g suji lightly and cook with finely grated carrot (20 g) and warm water.',
        'Scramble or dice 1 boiled egg (50 g) and fold gently into the warm soft upma with 3 g ghee.',
      ],
      ingredients: [
        mkIng('Semolina (Suji / Rava)', 30, '3 tbsp'),
        mkIng('Boiled Hen Egg', 50, '1 whole egg'),
        mkIng('Carrot', 20, '2 tbsp'),
        mkIng('Cow Ghee', 3, '1/2 tsp'),
      ],
    },
    {
      id: 8,
      title: 'Ragi Til Jaggery Energy Laddu',
      category: 'Snack & Fruit',
      region: 'Pan-Indian',
      age_group_label: '1 – 6 years',
      age_min_months: 12,
      servings_count: 1,
      prep_time_mins: 15,
      dietary_tags: ['vegetarian', 'calcium_rich', 'iron_rich'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Roast 20 g ragi flour in 4 g ghee until fragrant; dry-roast and grind 10 g sesame seeds.',
        'Melt 12 g jaggery with a splash of water, mix in ragi and sesame powder, and roll into soft bite-sized laddus.',
      ],
      ingredients: [
        mkIng('Finger Millet (Ragi Flour)', 20, '2 tbsp'),
        mkIng('Sesame Seeds (Til)', 10, '1 tbsp'),
        mkIng('Jaggery (Gud / Bella)', 12, '1 tbsp'),
        mkIng('Cow Ghee', 4, '1 tsp'),
      ],
    },
    {
      id: 9,
      title: 'Papaya & Guava Vitamin C Fruit Cup',
      category: 'Snack & Fruit',
      region: 'Pan-Indian',
      age_group_label: '9 months – 6 years',
      age_min_months: 9,
      servings_count: 1,
      prep_time_mins: 8,
      dietary_tags: ['vegetarian', 'vitamin_c_rich'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Wash, peel, and deseed ripe papaya (60 g) and soft ripe guava (40 g).',
        'Cut into soft small cubes or mash for younger toddlers to support iron absorption after meals.',
      ],
      ingredients: [mkIng('Ripe Papaya', 60, '1/2 cup'), mkIng('Guava', 40, '1/2 small guava')],
    },
    {
      id: 10,
      title: 'Sweet Potato & Moong Dal Puree',
      category: 'Porridge & Complementary',
      region: 'Pan-Indian',
      age_group_label: '6 – 24 months',
      age_min_months: 6,
      servings_count: 1,
      prep_time_mins: 20,
      dietary_tags: ['vegetarian', 'vitamin_a_rich', 'complementary'],
      image_path: '',
      is_public: 1,
      instructions: [
        'Boil 45 g peeled sweet potato and 15 g yellow moong dal until completely tender.',
        'Mash to a smooth consistency with 3 g ghee; thin with warm boiled water if needed for 6–8 month infants.',
      ],
      ingredients: [
        mkIng('Sweet Potato', 45, '1/3 cup'),
        mkIng('Yellow Moong Dal (Split)', 15, '1 tbsp'),
        mkIng('Cow Ghee', 3, '1/2 tsp'),
      ],
    },
  ];

  const recipes = baseRecipes.map((r) =>
    computeRecipeMacros(
      {
        ...r,
        serving_size_g: 0,
        allergen_tags: [],
        total_calories_kcal: 0,
        total_protein_g: 0,
        total_carbs_g: 0,
        total_fat_g: 0,
        total_fibre_g: null,
        total_calcium_mg: null,
        total_iron_mg: null,
        estimated_cost_inr: 0,
      },
      foods
    )
  );

  const children: StaticChild[] = [
    {
      id: 1,
      child_code: 'AWC-2026-001',
      full_name: 'Aarav Gowda (Demo)',
      date_of_birth: '2024-02-15',
      gender: 'male',
      parent_name: 'Lakshmi Devi',
      parent_phone: '9900112233',
      village_address: 'Hootagalli Ward 4, Mysuru',
      centre_id: 1,
      registration_date: '2025-06-10',
      dietary_preference: 'vegetarian',
      allergies: [],
      notes: 'Demonstration child profile linked to demo parent account.',
      is_active: 1,
    },
    {
      id: 2,
      child_code: 'AWC-2026-002',
      full_name: 'Diya Nair (Demo)',
      date_of_birth: '2023-06-20',
      gender: 'female',
      parent_name: 'Lakshmi Devi',
      parent_phone: '9900112233',
      village_address: 'Hootagalli Ward 4, Mysuru',
      centre_id: 1,
      registration_date: '2025-06-10',
      dietary_preference: 'eggetarian',
      allergies: ['peanut'],
      notes: 'Demonstration child profile with groundnut allergy note.',
      is_active: 1,
    },
    {
      id: 3,
      child_code: 'AWC-2026-003',
      full_name: 'Vihaan Kulkarni (Demo)',
      date_of_birth: '2022-09-12',
      gender: 'male',
      parent_name: 'Prakash Kulkarni',
      parent_phone: '9822100200',
      village_address: 'Kothrud Sector B, Pune',
      centre_id: 2,
      registration_date: '2025-07-04',
      dietary_preference: 'vegetarian',
      allergies: [],
      notes: 'Demonstration profile tracking steady catch-up growth.',
      is_active: 1,
    },
    {
      id: 4,
      child_code: 'AWC-2026-004',
      full_name: 'Ananya Verma (Demo)',
      date_of_birth: '2025-03-08',
      gender: 'female',
      parent_name: 'Rekha Verma',
      parent_phone: '9415112233',
      village_address: 'Sarnath Block 2, Varanasi',
      centre_id: 3,
      registration_date: '2025-11-15',
      dietary_preference: 'vegetarian',
      allergies: [],
      notes: 'Demonstration infant profile transitioning to soft complementary feeds.',
      is_active: 1,
    },
    {
      id: 5,
      child_code: 'AWC-2026-005',
      full_name: 'Reyansh Patil (Demo)',
      date_of_birth: '2021-11-28',
      gender: 'male',
      parent_name: 'Smita Patil',
      parent_phone: '9822998877',
      village_address: 'Kothrud Sector B, Pune',
      centre_id: 2,
      registration_date: '2025-04-22',
      dietary_preference: 'eggetarian',
      allergies: [],
      notes: 'Demonstration preschooler profile.',
      is_active: 1,
    },
    {
      id: 6,
      child_code: 'AWC-2026-006',
      full_name: 'Kavya Shetty (Demo)',
      date_of_birth: '2024-08-19',
      gender: 'female',
      parent_name: 'Ramesh Shetty',
      parent_phone: '9845776655',
      village_address: 'Hootagalli Ward 4, Mysuru',
      centre_id: 1,
      registration_date: '2025-09-01',
      dietary_preference: 'vegetarian',
      allergies: ['milk'],
      notes: 'Demonstration profile with dairy sensitivity note.',
      is_active: 1,
    },
  ];

  const growthSamples: Array<{ child_id: number; date: string; w: number; h: number; method: 'recumbent_length' | 'standing_height'; note: string }> = [
    { child_id: 1, date: '2026-08-15', w: 12.1, h: 90.0, method: 'standing_height', note: 'Routine August screening' },
    { child_id: 1, date: '2026-10-15', w: 12.6, h: 91.6, method: 'standing_height', note: 'Routine October screening' },
    { child_id: 1, date: '2026-11-28', w: 12.9, h: 92.4, method: 'standing_height', note: 'Steady weight & height gain' },
    { child_id: 2, date: '2026-09-20', w: 11.4, h: 93.2, method: 'standing_height', note: 'Post-viral recovery check' },
    { child_id: 2, date: '2026-11-25', w: 11.8, h: 94.6, method: 'standing_height', note: 'Improving appetite, follow-up continued' },
    { child_id: 3, date: '2026-09-12', w: 15.6, h: 102.0, method: 'standing_height', note: 'Routine check' },
    { child_id: 3, date: '2026-11-20', w: 16.2, h: 103.5, method: 'standing_height', note: 'Within expected WHO interval' },
    { child_id: 4, date: '2026-09-08', w: 9.2, h: 78.5, method: 'recumbent_length', note: 'Length board measurement' },
    { child_id: 4, date: '2026-11-22', w: 9.8, h: 81.2, method: 'recumbent_length', note: 'Active complementary feeding' },
    { child_id: 5, date: '2026-11-18', w: 18.0, h: 109.2, method: 'standing_height', note: 'Pre-school monthly screening' },
    { child_id: 6, date: '2026-10-19', w: 9.1, h: 83.0, method: 'standing_height', note: 'Follow-up scheduled with ANM' },
    { child_id: 6, date: '2026-11-29', w: 9.4, h: 84.1, method: 'standing_height', note: 'Slow positive weight gain' },
  ];

  const growth_records: StaticGrowth[] = [];
  const follow_ups: StaticFollowUp[] = [];
  let gId = 1;
  let fId = 1;
  for (const s of growthSamples) {
    const ch = children.find((c) => c.id === s.child_id)!;
    const evalRes = evaluateGrowth({
      gender: ch.gender,
      dob: ch.date_of_birth,
      measurementDate: s.date,
      weightKg: s.w,
      heightCm: s.h,
      measurementMethod: s.method,
    });
    const rec: StaticGrowth = {
      id: gId++,
      child_id: s.child_id,
      measurement_date: s.date,
      age_months: evalRes.age_months,
      weight_kg: s.w,
      height_cm: s.h,
      measurement_method: s.method,
      wfa_zscore: evalRes.wfa_zscore,
      hfa_zscore: evalRes.hfa_zscore,
      wfh_zscore: evalRes.wfh_zscore,
      bmi: evalRes.bmi,
      bmi_zscore: evalRes.bmi_zscore,
      wfa_status: evalRes.wfa_status,
      hfa_status: evalRes.hfa_status,
      wfh_status: evalRes.wfh_status,
      screening_summary: evalRes.screening_summary,
      reference_standard_note: evalRes.reference_standard_note,
      requires_follow_up: evalRes.requires_follow_up ? 1 : 0,
      notes: s.note,
    };
    growth_records.push(rec);
    if (evalRes.requires_follow_up && s.date.startsWith('2026-11')) {
      follow_ups.push({
        id: fId++,
        child_id: s.child_id,
        growth_record_id: rec.id,
        reason: evalRes.screening_summary,
        priority: (evalRes.wfa_zscore ?? 0) < -3 || (evalRes.wfh_zscore ?? 0) < -3 ? 'urgent_referral' : 'priority',
        due_date: '2026-12-15',
        status: 'pending',
        resolution_notes: 'Review feeding frequency and refer to PHC/ANM for clinical check.',
      });
    }
  }

  return {
    centres,
    users,
    children,
    parent_child_links: [
      { id: 1, parent_user_id: 4, child_id: 1, relationship_type: 'Mother' },
      { id: 2, parent_user_id: 4, child_id: 2, relationship_type: 'Mother' },
    ],
    growth_records,
    follow_ups,
    nutrition_assessments: [
      {
        id: 1,
        child_id: 2,
        assessment_date: '2026-11-26',
        dietary_notes: 'Child consumes morning rice gruel and mid-day khichdi; evening snack intake is irregular.',
        estimated_calories_kcal: 860,
        estimated_protein_g: 11.5,
        potential_gaps: JSON.stringify([
          'Energy intake slightly below general 1110 kcal reference range',
          'Irregular evening energy-dense snack',
        ]),
        recommended_food_groups: JSON.stringify([
          'Pulses & Legumes',
          'Seasonal Fruits',
          'Energy-Dense Millets (Ragi)',
          'Eggs (where accepted)',
        ]),
        follow_up_suggestions:
          'Offer an energy-dense evening snack (ragi-til laddu or banana-sattu mash) and schedule repeat weight check in 15 days.',
        data_basis_note:
          'Assessment combines recorded growth screening indicators and worker-reported dietary intake recall. Height and weight alone do not measure blood micronutrients.',
      },
    ],
    foods,
    recipes,
    meal_plans: [],
    meal_distributions: [
      { id: 1, distribution_date: '2026-12-04', centre_id: 1, child_id: 1, meal_type: 'breakfast', menu_item: 'Ragi Banana Malt Porridge', quantity_served: '1 bowl (120 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 2, distribution_date: '2026-12-04', centre_id: 1, child_id: 1, meal_type: 'lunch', menu_item: 'Moong Dal Vegetable Khichdi with Curd', quantity_served: '1 plate (180 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 3, distribution_date: '2026-12-04', centre_id: 1, child_id: 2, meal_type: 'breakfast', menu_item: 'Ragi Banana Malt Porridge', quantity_served: '1 bowl (110 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 4, distribution_date: '2026-12-04', centre_id: 1, child_id: 2, meal_type: 'lunch', menu_item: 'Moong Dal Vegetable Khichdi with Curd', quantity_served: '1 plate (160 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 5, distribution_date: '2026-12-05', centre_id: 1, child_id: 1, meal_type: 'lunch', menu_item: 'Masoor Dal Pumpkin Rice Bowl', quantity_served: '1 plate (180 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 6, distribution_date: '2026-12-05', centre_id: 1, child_id: 2, meal_type: 'lunch', menu_item: 'Masoor Dal Pumpkin Rice Bowl', quantity_served: '1 plate (160 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 7, distribution_date: '2026-12-05', centre_id: 1, child_id: 6, meal_type: 'take_home_ration', menu_item: 'Ragi Flour & Moong Dal THR Pack', quantity_served: '500 g pack', attendance_status: 'take_home', notes: 'Routine daily distribution' },
      { id: 8, distribution_date: '2026-12-05', centre_id: 2, child_id: 3, meal_type: 'breakfast', menu_item: 'Vegetable Poha with Crushed Groundnut', quantity_served: '1 bowl (150 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
      { id: 9, distribution_date: '2026-12-05', centre_id: 2, child_id: 5, meal_type: 'lunch', menu_item: 'Palak Paneer Soft Roti Meal', quantity_served: '1 plate (190 g)', attendance_status: 'present', notes: 'Routine daily distribution' },
    ],
    notifications: [
      {
        id: 1,
        user_id: 2,
        child_id: 2,
        category: 'follow_up_alert',
        title: 'Follow-up due for Diya Nair (Demo)',
        message: 'Recent WHO screening indicator flagged weight-for-age below -2 SD. Schedule confirmatory review with ANM/PHC.',
        is_read: 0,
        created_at: now,
      },
      {
        id: 2,
        user_id: 2,
        child_id: 6,
        category: 'measurement_due',
        title: 'Monthly growth check approaching for Kavya Shetty (Demo)',
        message: 'Next monthly height and weight screening measurement is due within 7 days.',
        is_read: 0,
        created_at: now,
      },
      {
        id: 3,
        user_id: 4,
        child_id: 2,
        category: 'parent_update',
        title: 'Updated meal suggestion for Diya Nair (Demo)',
        message: 'Your Anganwadi worker recommends adding a nutrient-dense evening snack such as mashed banana with roasted sattu or ragi porridge.',
        is_read: 0,
        created_at: now,
      },
      {
        id: 4,
        user_id: 4,
        child_id: 1,
        category: 'meal_reminder',
        title: 'Aarav Gowda (Demo) monthly weighing reminder',
        message: 'Please bring Aarav to Nandini Anganwadi Centre for routine December growth measurement.',
        is_read: 0,
        created_at: now,
      },
      {
        id: 5,
        user_id: 1,
        child_id: null,
        category: 'system',
        title: 'Demonstration dataset initialized',
        message: 'Browser preview mode initialized with 3 Anganwadi centres, 6 demonstration child profiles, and 30 Indian food records.',
        is_read: 1,
        created_at: now,
      },
    ],
    datasets: [
      {
        id: 1,
        dataset_name: 'Initial Indian Complementary & Anganwadi Food Reference Seed',
        source_name: 'ICMR-NIN Indian Food Composition Tables (Demonstration Alignment)',
        source_url: 'https://www.nin.res.in/ifct.html',
        dataset_version: '2026.1-demo',
        file_name: 'seed_indian_foods.json',
        record_count: foods.length,
        verification_status: 'demonstration_data',
        imported_by_name: 'Dr. Ananya Sharma',
        imported_at: now,
      },
    ],
    settings: [
      { key: 'centre_default_budget_inr', value: '35', description: 'Default daily supplementary meal budget target per child (INR)' },
      { key: 'measurement_reminder_days', value: '30', description: 'Days between routine child growth measurements' },
      { key: 'academic_prototype_banner', value: 'Academic & Local Prototype — WHO indicators are screening tools, not medical diagnoses.', description: 'Displayed safety notice' },
    ],
    audit_logs: [
      { id: 1, user_id: 1, user_role: 'admin', actor_name: 'Dr. Ananya Sharma', action: 'INIT_DEMO_DATA', entity_type: 'system', entity_id: '1', details: 'Demonstration dataset ready', created_at: now },
    ],
    contact_feedback: [],
  };
}

function loadStore(): StaticStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StaticStore;
    }
  } catch {
    // ignore storage parse failure
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(store: StaticStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota issues
  }
}

function nextId(rows: Array<{ id?: unknown }>): number {
  let max = 0;
  for (const r of rows) {
    const n = Number(r.id || 0);
    if (n > max) max = n;
  }
  return max + 1;
}

function makeError(msg: string, status: number): ApiError {
  const err = new Error(msg) as ApiError;
  err.status = status;
  return err;
}

function getAuthedUser(store: StaticStore, authHeader: string | null): StaticUser {
  if (!authHeader || !authHeader.startsWith('Bearer static:')) {
    throw makeError('Authentication required.', 401);
  }
  const id = Number(authHeader.slice('Bearer static:'.length));
  const user = store.users.find((u) => u.id === id);
  if (!user || !user.is_active) {
    throw makeError('Session invalid or account deactivated.', 401);
  }
  return user;
}

function canAccessChildStatic(store: StaticStore, user: StaticUser, childId: number): boolean {
  if (user.role === 'admin' || user.role === 'worker') return true;
  return store.parent_child_links.some((l) => l.parent_user_id === user.id && l.child_id === childId);
}

function generateSlotStatic(
  store: StaticStore,
  input: {
    age_months: number;
    dietary_preference: string;
    regional_preference: string;
    allergies: string[];
    available_ingredients: string[];
    daily_budget_inr: number;
  },
  slot: 'breakfast' | 'morning_snack' | 'lunch' | 'evening_snack' | 'dinner',
  excludeIds: number[] = []
) {
  const ref = getAgeNutritionReference(input.age_months);
  const allergiesLower = input.allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);
  const availableLower = input.available_ingredients.map((a) => a.toLowerCase().trim()).filter(Boolean);
  const slotBudget = input.daily_budget_inr / 5;
  const slotMap: Record<string, string[]> = {
    breakfast: ['Breakfast', 'Porridge & Complementary'],
    morning_snack: ['Snack & Fruit', 'Porridge & Complementary'],
    lunch: ['Main Meal', 'Lunch & Dinner'],
    evening_snack: ['Snack & Fruit', 'Energy Dense Snack'],
    dinner: ['Main Meal', 'Lunch & Dinner', 'Porridge & Complementary'],
  };

  const scored = store.recipes
    .map((recipe) => {
      if (recipe.age_min_months > input.age_months) return null;
      const dTags = recipe.dietary_tags.map((t) => t.toLowerCase());
      if (input.dietary_preference === 'vegetarian' && (dTags.includes('egg') || dTags.includes('eggetarian') || dTags.includes('non_vegetarian'))) {
        return null;
      }
      if (input.dietary_preference === 'eggetarian' && dTags.includes('non_vegetarian')) return null;

      if (
        allergiesLower.some(
          (al) => recipe.allergen_tags.some((ra) => ra.includes(al) || al.includes(ra)) || recipe.title.toLowerCase().includes(al)
        )
      ) {
        return null;
      }

      const ingDetails = recipe.ingredients.map((ing) => {
        const food = store.foods.find((f) => f.id === ing.food_item_id);
        return { ing, food };
      });
      for (const { ing, food } of ingDetails) {
        if (!food) continue;
        const fAll = JSON.parse(food.allergen_tags || '[]') as string[];
        if (allergiesLower.some((al) => fAll.includes(al) || food.name.toLowerCase().includes(al))) return null;
        if (food.age_min_months > input.age_months || ing.quantity_g <= 0) return null;
      }

      let score = 50;
      const reasons: string[] = [];
      if (slotMap[slot].includes(recipe.category)) {
        score += 25;
        reasons.push(`Matches ${slot.replace('_', ' ')} category`);
      }
      if (excludeIds.includes(recipe.id)) score -= 35;
      if (
        input.regional_preference === 'Pan-Indian' ||
        recipe.region.toLowerCase() === input.regional_preference.toLowerCase() ||
        recipe.region === 'Pan-Indian'
      ) {
        score += 18;
        reasons.push(`Fits ${input.regional_preference} preference`);
      }
      if (availableLower.length > 0) {
        const matched = ingDetails.filter(({ food }) => food && availableLower.some((av) => food.name.toLowerCase().includes(av)));
        if (matched.length > 0) {
          score += matched.length * 14;
          reasons.push(`Uses ${matched.map((m) => m.food!.name).join(', ')}`);
        }
      }
      const scaledCost = Math.round(recipe.estimated_cost_inr * ref.portion_scale * 100) / 100;
      if (scaledCost <= slotBudget * 1.15) {
        score += 15;
        reasons.push(`Within ₹${slotBudget.toFixed(0)} slot budget`);
      }
      score += Math.min(18, recipe.total_protein_g * ref.portion_scale * 2.2);
      if ((recipe.total_iron_mg ?? 0) > 1.2) score += 8;
      return { recipe, ingDetails, score, reasons };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    const safeFoods = store.foods.filter((f) => {
      if (f.age_min_months > input.age_months) return false;
      const al = JSON.parse(f.allergen_tags || '[]') as string[];
      return !allergiesLower.some((a) => al.includes(a));
    });
    const cereal = safeFoods.find((f) => f.category === 'Cereals & Millets') || safeFoods[0];
    const pulse = safeFoods.find((f) => f.category === 'Pulses & Legumes') || safeFoods[1] || cereal;
    const cal = Math.round(((cereal?.calories_kcal ?? 150) * 0.3 + (pulse?.calories_kcal ?? 100) * 0.2) * 10) / 10;
    const prot = Math.round(((cereal?.protein_g ?? 3) * 0.3 + (pulse?.protein_g ?? 4) * 0.2) * 10) / 10;
    return {
      meal_slot: slot,
      meal_name: `${cereal?.name ?? 'Soft Cereal'} & ${pulse?.name ?? 'Dal'} Mash`,
      recipe_id: null,
      ingredients: [
        ...(cereal ? [{ food_item_id: cereal.id, name: cereal.name, quantity_g: 30, unit_label: '30 g' }] : []),
        ...(pulse && pulse.id !== cereal?.id ? [{ food_item_id: pulse.id, name: pulse.name, quantity_g: 20, unit_label: '20 g' }] : []),
      ],
      portion_info: `Age-scaled soft portion (~80 g cooked). ${ref.texture_guidance}`,
      calories_kcal: cal,
      protein_g: prot,
      carbs_g: Math.round(cal * 0.16),
      fat_g: 1.5,
      micronutrients: { calcium_mg: null, iron_mg: null, fibre_g: null },
      missing_nutrients_note: 'Partial micronutrient data: fallback simple combination generated after strict allergen exclusions.',
      estimated_cost_inr: 6.5,
      instructions: `Wash and pressure-cook ${cereal?.name ?? 'grain'} and ${pulse?.name ?? 'dal'} together until soft.`,
      score_explanation: 'Generated safely under strict allergen and age-safety exclusions.',
    };
  }

  const chosen = scored[0];
  const scale = ref.portion_scale;
  return {
    meal_slot: slot,
    meal_name: chosen.recipe.title,
    recipe_id: chosen.recipe.id,
    ingredients: chosen.ingDetails.map(({ ing, food }) => ({
      food_item_id: ing.food_item_id,
      name: food?.name || ing.name || 'Ingredient',
      quantity_g: Math.round(ing.quantity_g * scale),
      unit_label: `${Math.round(ing.quantity_g * scale)} g`,
    })),
    portion_info: `${Math.round(chosen.recipe.serving_size_g * scale)} g cooked portion (${ref.age_bracket.split('(')[0].trim()})`,
    calories_kcal: Math.round(chosen.recipe.total_calories_kcal * scale * 10) / 10,
    protein_g: Math.round(chosen.recipe.total_protein_g * scale * 10) / 10,
    carbs_g: Math.round(chosen.recipe.total_carbs_g * scale * 10) / 10,
    fat_g: Math.round(chosen.recipe.total_fat_g * scale * 10) / 10,
    micronutrients: {
      calcium_mg: chosen.recipe.total_calcium_mg !== null ? Math.round(chosen.recipe.total_calcium_mg * scale * 10) / 10 : null,
      iron_mg: chosen.recipe.total_iron_mg !== null ? Math.round(chosen.recipe.total_iron_mg * scale * 10) / 10 : null,
      fibre_g: chosen.recipe.total_fibre_g !== null ? Math.round(chosen.recipe.total_fibre_g * scale * 10) / 10 : null,
    },
    missing_nutrients_note: 'All core macro and tracked micronutrients available from linked food records.',
    estimated_cost_inr: Math.round(chosen.recipe.estimated_cost_inr * scale * 100) / 100,
    instructions: chosen.recipe.instructions.join(' '),
    score_explanation: chosen.reasons.length > 0 ? chosen.reasons.join(' · ') : 'Selected by balanced rule scoring.',
  };
}

export async function handleStaticApi<T>(path: string, options: RequestInit = {}, authHeader: string | null = null): Promise<T> {
  const store = loadStore();
  const method = (options.method || 'GET').toUpperCase();
  const urlObj = new URL(path, 'http://localhost');
  const pathname = urlObj.pathname;
  const qp = urlObj.searchParams;
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const todayIso = new Date().toISOString().slice(0, 10);

  let body: Record<string, any> = {};
  if (typeof options.body === 'string' && options.body.trim()) {
    try {
      body = JSON.parse(options.body);
    } catch {
      body = {};
    }
  }

  // PUBLIC ENDPOINTS
  if (pathname === '/api/public/overview' && method === 'GET') {
    return {
      centres_count: store.centres.filter((c) => c.is_active).length,
      foods_count: store.foods.length,
      recipes_count: store.recipes.filter((r) => r.is_public).length,
      sourced_national_stats: [
        { label: 'Stunting (Children under 5)', value: '35.5%', source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare, Govt. of India' },
        { label: 'Underweight (Children under 5)', value: '32.1%', source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare, Govt. of India' },
        { label: 'Wasting (Children under 5)', value: '19.3%', source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare, Govt. of India' },
        { label: 'Minimum Acceptable Diet (6–23m)', value: '11.3%', source: 'NFHS-5 (2019–21), Infant & Young Child Feeding Indicators' },
      ],
    } as T;
  }

  if (pathname === '/api/public/contact' && method === 'POST') {
    if (!body.name || !body.email || !body.subject || !body.message) {
      throw makeError('Name, email, subject, and message are required.', 400);
    }
    const id = nextId(store.contact_feedback);
    store.contact_feedback.unshift({
      id,
      name: String(body.name).trim(),
      email: String(body.email).trim(),
      role_or_affiliation: String(body.role_or_affiliation || '').trim(),
      subject: String(body.subject).trim(),
      message: String(body.message).trim(),
      created_at: now,
    });
    saveStore(store);
    return { id, message: 'Thank you. Your feedback has been recorded.' } as T;
  }

  if (pathname === '/api/public/recipes' && method === 'GET') {
    const category = (qp.get('category') || '').trim();
    const region = (qp.get('region') || '').trim();
    const search = (qp.get('search') || '').trim().toLowerCase();
    const list = store.recipes.filter((r) => {
      if (!r.is_public) return false;
      if (category && category !== 'All' && r.category !== category) return false;
      if (region && region !== 'All' && r.region !== region) return false;
      if (search && !r.title.toLowerCase().includes(search) && !r.dietary_tags.join(' ').toLowerCase().includes(search)) return false;
      return true;
    });
    return { recipes: list } as T;
  }

  // AUTH ENDPOINTS
  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) throw makeError('Email and password are required.', 400);
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.password_hash !== hashStaticPassword(password)) {
      throw makeError('Invalid email or password.', 401);
    }
    if (!user.is_active) throw makeError('This account is currently deactivated. Contact an administrator.', 403);
    const centre = store.centres.find((c) => c.id === user.centre_id);
    return {
      token: `static:${user.id}`,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        centre_id: user.centre_id,
        centre_name: centre?.name ?? null,
        centre_code: centre?.code ?? null,
      },
    } as T;
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const { full_name, email, phone, password, child_code, relationship_type } = body;
    if (!full_name || !email || !password) throw makeError('Full name, email, and password are required.', 400);
    if (String(password).length < 8) throw makeError('Password must be at least 8 characters long.', 400);
    const emailClean = String(email).trim().toLowerCase();
    if (store.users.some((u) => u.email.toLowerCase() === emailClean)) {
      throw makeError('An account with this email address already exists.', 409);
    }

    const trimmedCode = child_code ? String(child_code).trim() : '';
    const normalizedPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
    let matchedChild: StaticChild | undefined;
    if (trimmedCode) {
      if (normalizedPhone.length < 10) {
        throw makeError('Enter the 10-digit parent mobile number registered with this Child Key.', 400);
      }
      matchedChild = store.children.find((c) => c.is_active && c.child_code.toUpperCase() === trimmedCode.toUpperCase());
      if (!matchedChild) {
        throw makeError(`No active child found with Child Key "${trimmedCode}". Please confirm the key with your Anganwadi worker.`, 400);
      }
      if (matchedChild.parent_phone.replace(/\D/g, '').slice(-10) !== normalizedPhone) {
        throw makeError(`The mobile number does not match the parent mobile registered for Child Key ${matchedChild.child_code}.`, 400);
      }
    }

    const uid = nextId(store.users);
    const newUser: StaticUser = {
      id: uid,
      full_name: String(full_name).trim(),
      email: emailClean,
      phone: phone ? String(phone).trim() : null,
      password_hash: hashStaticPassword(String(password)),
      role: 'parent',
      centre_id: matchedChild ? matchedChild.centre_id : null,
      is_active: 1,
      created_at: now,
    };
    store.users.push(newUser);
    if (matchedChild) {
      store.parent_child_links.push({
        id: nextId(store.parent_child_links),
        parent_user_id: uid,
        child_id: matchedChild.id,
        relationship_type: relationship_type ? String(relationship_type).trim() : 'Parent / Guardian',
      });
    }
    saveStore(store);

    return {
      token: `static:${uid}`,
      user: {
        id: uid,
        email: newUser.email,
        full_name: newUser.full_name,
        role: 'parent',
        centre_id: newUser.centre_id,
        phone: newUser.phone,
      },
      linked_child_id: matchedChild?.id ?? null,
      linked_child_code: matchedChild?.child_code ?? null,
    } as T;
  }

  // AUTHENTICATED ENDPOINTS
  const user = getAuthedUser(store, authHeader);

  if (pathname === '/api/auth/me' && method === 'GET') {
    const centre = store.centres.find((c) => c.id === user.centre_id);
    return {
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        centre_id: user.centre_id,
        centre_name: centre?.name ?? null,
        centre_code: centre?.code ?? null,
      },
    } as T;
  }

  if (pathname === '/api/auth/change-password' && method === 'POST') {
    if (!body.current_password || !body.new_password || String(body.new_password).length < 8) {
      throw makeError('Current password and a new password (min 8 characters) are required.', 400);
    }
    if (user.password_hash !== hashStaticPassword(String(body.current_password))) {
      throw makeError('Current password is incorrect.', 400);
    }
    user.password_hash = hashStaticPassword(String(body.new_password));
    saveStore(store);
    return { message: 'Password updated successfully.' } as T;
  }

  if (pathname === '/api/centres' && method === 'GET') {
    return {
      centres: store.centres
        .filter((c) => c.is_active)
        .map((c) => ({
          ...c,
          enrolled_children: store.children.filter((ch) => ch.is_active && ch.centre_id === c.id).length,
        })),
    } as T;
  }

  if (pathname === '/api/growth/who-reference' && method === 'GET') {
    const gender = qp.get('gender') === 'female' ? 'female' : 'male';
    const metric = qp.get('metric') === 'hfa' ? 'hfa' : 'wfa';
    return {
      gender,
      metric,
      series: getWhoMedianSeries(gender, metric),
      source: 'WHO Child Growth Standards (2006, 0–60m) & WHO Growth Reference (2007, 61–72m)',
    } as T;
  }

  if (pathname === '/api/dashboard/summary' && method === 'GET') {
    if (user.role === 'parent') {
      const linkedIds = new Set(store.parent_child_links.filter((l) => l.parent_user_id === user.id).map((l) => l.child_id));
      const linkedChildren = store.children
        .filter((c) => c.is_active && linkedIds.has(c.id))
        .map((ch) => {
          const centre = store.centres.find((c) => c.id === ch.centre_id);
          const growths = store.growth_records.filter((g) => g.child_id === ch.id);
          const latestGrowth = growths[growths.length - 1] || null;
          const plans = store.meal_plans.filter((p) => p.child_id === ch.id);
          const openFollowUps = store.follow_ups.filter((f) => f.child_id === ch.id && (f.status === 'pending' || f.status === 'scheduled')).length;
          return {
            ...ch,
            centre_name: centre?.name || '',
            age_months: calculateAgeMonths(ch.date_of_birth, todayIso),
            latest_growth: latestGrowth,
            latest_meal_plan: plans[0] || null,
            open_follow_ups: openFollowUps,
          };
        });
      return {
        role: 'parent',
        linked_children: linkedChildren,
        unread_notifications: store.notifications.filter((n) => n.user_id === user.id && !n.is_read).length,
      } as T;
    }

    const activeChildren = store.children.filter((c) => c.is_active);
    let withinRange = 0;
    let flagged = 0;
    let unscreened = 0;
    const ageBuckets: Record<string, number> = { '6–11m': 0, '1–2y': 0, '2–4y': 0, '4–6y': 0 };
    for (const ch of activeChildren) {
      const ageM = calculateAgeMonths(ch.date_of_birth, todayIso);
      if (ageM < 12) ageBuckets['6–11m']++;
      else if (ageM < 24) ageBuckets['1–2y']++;
      else if (ageM < 48) ageBuckets['2–4y']++;
      else ageBuckets['4–6y']++;

      const chGrowths = store.growth_records.filter((g) => g.child_id === ch.id);
      const latest = chGrowths[chGrowths.length - 1];
      if (!latest) unscreened++;
      else if (latest.requires_follow_up) flagged++;
      else withinRange++;
    }

    const mealTypeCounts: Record<string, number> = {};
    for (const d of store.meal_distributions) {
      const t = String(d.meal_type || 'meal');
      mealTypeCounts[t] = (mealTypeCounts[t] || 0) + 1;
    }
    const monthlyMap: Record<string, { month: string; measurements: number; flagged: number }> = {};
    for (const g of store.growth_records) {
      const m = g.measurement_date.slice(0, 7);
      if (!monthlyMap[m]) monthlyMap[m] = { month: m, measurements: 0, flagged: 0 };
      monthlyMap[m].measurements++;
      if (g.requires_follow_up) monthlyMap[m].flagged++;
    }

    const openFollowUps = store.follow_ups
      .filter((f) => f.status === 'pending' || f.status === 'scheduled')
      .map((f) => {
        const ch = activeChildren.find((c) => c.id === f.child_id);
        const centre = ch ? store.centres.find((ct) => ct.id === ch.centre_id) : undefined;
        return ch ? { ...f, child_name: ch.full_name, child_code: ch.child_code, centre_name: centre?.name || '' } : null;
      })
      .filter(Boolean);

    return {
      role: user.role,
      kpis: {
        total_children: activeChildren.length,
        children_with_growth: new Set(store.growth_records.map((g) => g.child_id)).size,
        children_requiring_follow_up: new Set(openFollowUps.map((f: any) => f.child_id)).size,
        total_meal_distributions: store.meal_distributions.length,
      },
      charts: {
        screening_status: [
          { name: 'Within WHO Range', value: withinRange },
          { name: 'Follow-Up Flagged', value: flagged },
          { name: 'Pending Screening', value: unscreened },
        ],
        age_groups: Object.entries(ageBuckets).map(([name, value]) => ({ name, value })),
        meal_distributions_by_type: Object.entries(mealTypeCounts).map(([meal_type, count]) => ({ meal_type, count })),
        monthly_measurements: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
        centre_distribution: store.centres.map((ct) => ({
          name: ct.name,
          children: activeChildren.filter((c) => c.centre_id === ct.id).length,
        })),
      },
      recent_measurements: [...store.growth_records]
        .reverse()
        .slice(0, 6)
        .map((g) => {
          const ch = store.children.find((c) => c.id === g.child_id);
          return { ...g, child_name: ch?.full_name || '', child_code: ch?.child_code || '' };
        }),
      recent_activities: store.audit_logs.slice(0, 8),
      open_follow_ups: openFollowUps,
    } as T;
  }

  // CHILDREN & KEY LINKING
  if (pathname === '/api/parent/link-child' && method === 'POST') {
    if (user.role !== 'parent') throw makeError('Parent role required.', 403);
    const trimmedCode = String(body.child_code || '').trim();
    const normPhone = String(body.parent_phone || '').replace(/\D/g, '').slice(-10);
    if (!trimmedCode || normPhone.length < 10) {
      throw makeError('Child Key and registered 10-digit parent mobile number are required.', 400);
    }
    const child = store.children.find((c) => c.is_active && c.child_code.toUpperCase() === trimmedCode.toUpperCase());
    if (!child) {
      throw makeError(`No active child found with Child Key "${trimmedCode}". Please verify the key with your Anganwadi worker.`, 404);
    }
    if (child.parent_phone.replace(/\D/g, '').slice(-10) !== normPhone) {
      throw makeError(`The mobile number does not match the parent mobile registered for Child Key ${child.child_code}.`, 403);
    }
    if (!store.parent_child_links.some((l) => l.parent_user_id === user.id && l.child_id === child.id)) {
      store.parent_child_links.push({
        id: nextId(store.parent_child_links),
        parent_user_id: user.id,
        child_id: child.id,
        relationship_type: body.relationship_type ? String(body.relationship_type).trim() : 'Parent / Guardian',
      });
    }
    if (!user.centre_id) user.centre_id = child.centre_id;
    saveStore(store);
    return {
      child_id: child.id,
      child_code: child.child_code,
      child_name: child.full_name,
      message: `Linked to ${child.full_name} (${child.child_code}).`,
    } as T;
  }

  if (pathname === '/api/children' && method === 'GET') {
    const search = (qp.get('search') || '').trim().toLowerCase();
    const centreId = qp.get('centre_id') ? Number(qp.get('centre_id')) : null;
    const gender = qp.get('gender') || '';
    const followUpOnly = qp.get('follow_up') === 'true';

    let list = store.children.filter((c) => c.is_active);
    if (user.role === 'parent') {
      const linked = new Set(store.parent_child_links.filter((l) => l.parent_user_id === user.id).map((l) => l.child_id));
      list = list.filter((c) => linked.has(c.id));
    }
    if (centreId) list = list.filter((c) => c.centre_id === centreId);
    if (gender === 'male' || gender === 'female') list = list.filter((c) => c.gender === gender);
    if (search) {
      list = list.filter(
        (c) =>
          c.full_name.toLowerCase().includes(search) ||
          c.child_code.toLowerCase().includes(search) ||
          c.parent_name.toLowerCase().includes(search) ||
          c.village_address.toLowerCase().includes(search)
      );
    }
    if (followUpOnly) {
      list = list.filter((c) => store.follow_ups.some((f) => f.child_id === c.id && (f.status === 'pending' || f.status === 'scheduled')));
    }

    const enriched = [...list].reverse().map((c) => {
      const centre = store.centres.find((ct) => ct.id === c.centre_id);
      const growths = store.growth_records.filter((g) => g.child_id === c.id);
      const latest = growths[growths.length - 1];
      return {
        ...c,
        centre_name: centre?.name || '',
        centre_code: centre?.code || '',
        age_months: calculateAgeMonths(c.date_of_birth, todayIso),
        latest_weight_kg: latest?.weight_kg ?? null,
        latest_height_cm: latest?.height_cm ?? null,
        latest_measurement_date: latest?.measurement_date ?? null,
        latest_wfa_status: latest?.wfa_status ?? null,
        latest_requires_follow_up: latest?.requires_follow_up ?? null,
      };
    });
    return { children: enriched } as T;
  }

  if (pathname === '/api/children' && method === 'POST') {
    if (user.role !== 'admin' && user.role !== 'worker') throw makeError('Worker or Admin role required.', 403);
    if (!body.full_name || !body.date_of_birth || !body.gender || !body.parent_name || !body.parent_phone || !body.village_address || !body.centre_id) {
      throw makeError('All mandatory child registration fields are required.', 400);
    }
    const id = nextId(store.children);
    const childCode = `AWC-${new Date().getFullYear()}-${String(id).padStart(3, '0')}`;
    const allergies = Array.isArray(body.allergies)
      ? body.allergies.map((a: unknown) => String(a).trim()).filter(Boolean)
      : typeof body.allergies === 'string'
      ? body.allergies.split(',').map((a: string) => a.trim()).filter(Boolean)
      : [];
    const created: StaticChild = {
      id,
      child_code: childCode,
      full_name: String(body.full_name).trim(),
      date_of_birth: String(body.date_of_birth),
      gender: body.gender === 'female' ? 'female' : 'male',
      parent_name: String(body.parent_name).trim(),
      parent_phone: String(body.parent_phone).trim(),
      village_address: String(body.village_address).trim(),
      centre_id: Number(body.centre_id),
      registration_date: body.registration_date || todayIso,
      dietary_preference: ['vegetarian', 'eggetarian', 'non_vegetarian'].includes(body.dietary_preference) ? body.dietary_preference : 'vegetarian',
      allergies,
      notes: body.notes ? String(body.notes).trim() : '',
      is_active: 1,
    };
    store.children.push(created);
    store.audit_logs.unshift({ id: nextId(store.audit_logs), user_id: user.id, user_role: user.role, actor_name: user.full_name, action: 'CREATE_CHILD', entity_type: 'child', entity_id: String(id), details: `Registered ${childCode}`, created_at: now });
    saveStore(store);
    return { child: created } as T;
  }

  const childDetailMatch = pathname.match(/^\/api\/children\/(\d+)$/);
  if (childDetailMatch) {
    const cid = Number(childDetailMatch[1]);
    if (!canAccessChildStatic(store, user, cid)) throw makeError('Access denied. Parents may only view linked children.', 403);
    const child = store.children.find((c) => c.id === cid && c.is_active);
    if (!child) throw makeError('Child profile not found.', 404);

    if (method === 'GET') {
      const centre = store.centres.find((ct) => ct.id === child.centre_id);
      const ageMonths = calculateAgeMonths(child.date_of_birth, todayIso);
      return {
        child: {
          ...child,
          centre_name: centre?.name || '',
          centre_code: centre?.code || '',
          district: centre?.district || '',
          state: centre?.state || '',
          age_months: ageMonths,
        },
        nutrition_reference: getAgeNutritionReference(ageMonths),
        growth_records: store.growth_records.filter((g) => g.child_id === cid),
        nutrition_assessments: store.nutrition_assessments.filter((a) => a.child_id === cid).reverse(),
        meal_plans: store.meal_plans.filter((m) => m.child_id === cid),
        meal_distributions: store.meal_distributions.filter((d) => d.child_id === cid).slice(0, 30),
        follow_ups: store.follow_ups.filter((f) => f.child_id === cid).reverse(),
      } as T;
    }

    if (method === 'PUT') {
      const allergies = Array.isArray(body.allergies)
        ? body.allergies.map((a: unknown) => String(a).trim()).filter(Boolean)
        : typeof body.allergies === 'string'
        ? body.allergies.split(',').map((a: string) => a.trim()).filter(Boolean)
        : child.allergies;
      if (user.role !== 'parent') {
        if (body.full_name) child.full_name = String(body.full_name).trim();
        if (body.date_of_birth) child.date_of_birth = String(body.date_of_birth);
        if (body.gender === 'male' || body.gender === 'female') child.gender = body.gender;
        if (body.parent_name) child.parent_name = String(body.parent_name).trim();
        if (body.village_address) child.village_address = String(body.village_address).trim();
        if (body.centre_id) child.centre_id = Number(body.centre_id);
      }
      if (body.parent_phone) child.parent_phone = String(body.parent_phone).trim();
      if (['vegetarian', 'eggetarian', 'non_vegetarian'].includes(body.dietary_preference)) {
        child.dietary_preference = body.dietary_preference;
      }
      child.allergies = allergies;
      if (body.notes !== undefined) child.notes = String(body.notes);
      saveStore(store);
      return { child } as T;
    }

    if (method === 'DELETE') {
      if (user.role === 'parent') throw makeError('Access denied.', 403);
      child.is_active = 0;
      saveStore(store);
      return { message: `Child record ${child.child_code} archived safely.` } as T;
    }
  }

  const childGrowthMatch = pathname.match(/^\/api\/children\/(\d+)\/growth$/);
  if (childGrowthMatch && method === 'POST') {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const cid = Number(childGrowthMatch[1]);
    const child = store.children.find((c) => c.id === cid && c.is_active);
    if (!child) throw makeError('Child not found.', 404);
    const w = Number(body.weight_kg);
    const h = Number(body.height_cm);
    if (!body.measurement_date || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || w >= 60 || h <= 30 || h >= 160) {
      throw makeError('Valid measurement date, weight (0–60 kg), and height (30–160 cm) are required.', 400);
    }
    const methodM = body.measurement_method === 'recumbent_length' ? 'recumbent_length' : 'standing_height';
    const evalRes = evaluateGrowth({
      gender: child.gender,
      dob: child.date_of_birth,
      measurementDate: String(body.measurement_date),
      weightKg: w,
      heightCm: h,
      measurementMethod: methodM,
    });
    const rec: StaticGrowth = {
      id: nextId(store.growth_records),
      child_id: cid,
      measurement_date: String(body.measurement_date),
      age_months: evalRes.age_months,
      weight_kg: w,
      height_cm: h,
      measurement_method: methodM,
      wfa_zscore: evalRes.wfa_zscore,
      hfa_zscore: evalRes.hfa_zscore,
      wfh_zscore: evalRes.wfh_zscore,
      bmi: evalRes.bmi,
      bmi_zscore: evalRes.bmi_zscore,
      wfa_status: evalRes.wfa_status,
      hfa_status: evalRes.hfa_status,
      wfh_status: evalRes.wfh_status,
      screening_summary: evalRes.screening_summary,
      reference_standard_note: evalRes.reference_standard_note,
      requires_follow_up: evalRes.requires_follow_up ? 1 : 0,
      notes: body.notes ? String(body.notes).trim() : '',
    };
    store.growth_records.push(rec);
    if (evalRes.requires_follow_up) {
      const dueDate = new Date(String(body.measurement_date) + 'T00:00:00Z');
      dueDate.setUTCDate(dueDate.getUTCDate() + 14);
      store.follow_ups.push({
        id: nextId(store.follow_ups),
        child_id: cid,
        growth_record_id: rec.id,
        reason: evalRes.screening_summary,
        priority: (evalRes.wfa_zscore ?? 0) < -3 || (evalRes.wfh_zscore ?? 0) < -3 ? 'urgent_referral' : 'priority',
        due_date: dueDate.toISOString().slice(0, 10),
        status: 'pending',
        resolution_notes: '',
      });
    }
    saveStore(store);
    return { growth_record: rec } as T;
  }

  const growthDelMatch = pathname.match(/^\/api\/growth\/(\d+)$/);
  if (growthDelMatch && method === 'DELETE') {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const gid = Number(growthDelMatch[1]);
    store.growth_records = store.growth_records.filter((g) => g.id !== gid);
    saveStore(store);
    return { message: 'Measurement removed.' } as T;
  }

  const childAssessMatch = pathname.match(/^\/api\/children\/(\d+)\/assessments$/);
  if (childAssessMatch && method === 'POST') {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const cid = Number(childAssessMatch[1]);
    const child = store.children.find((c) => c.id === cid && c.is_active);
    if (!child) throw makeError('Child not found.', 404);
    const dateStr = String(body.assessment_date || todayIso);
    const ageMonths = calculateAgeMonths(child.date_of_birth, dateStr);
    const ref = getAgeNutritionReference(ageMonths);
    const estCal = body.estimated_calories_kcal !== undefined && body.estimated_calories_kcal !== '' ? Number(body.estimated_calories_kcal) : null;
    const estProt = body.estimated_protein_g !== undefined && body.estimated_protein_g !== '' ? Number(body.estimated_protein_g) : null;
    const gaps: string[] = [];
    if (estCal !== null && estCal < ref.energy_kcal * 0.85) gaps.push(`Recorded energy estimate (${estCal} kcal) is below reference (${ref.energy_kcal} kcal).`);
    if (estProt !== null && estProt < ref.protein_g * 0.85) gaps.push(`Recorded protein estimate (${estProt} g) is below reference (${ref.protein_g} g).`);
    if (estCal === null && estProt === null) gaps.push('24-hour intake quantities not entered; dietary gaps cannot be quantified from anthropometry alone.');
    const assessment = {
      id: nextId(store.nutrition_assessments),
      child_id: cid,
      assessment_date: dateStr,
      dietary_notes: String(body.dietary_notes || '').trim(),
      estimated_calories_kcal: estCal,
      estimated_protein_g: estProt,
      potential_gaps: JSON.stringify(gaps),
      recommended_food_groups: JSON.stringify(['Cereals & Millets (Ragi, Parboiled Rice)', 'Pulses & Legumes (Moong Dal)', 'Leafy Vegetables (Palak, Carrot)', 'Seasonal Fruits (Papaya, Banana)']),
      follow_up_suggestions: String(body.follow_up_suggestions || 'Continue diverse Indian meals and monitor growth monthly.'),
      data_basis_note: 'Basis: Combines WHO anthropometric screening, worker-entered dietary recall, and general ICMR-NIN age guidance.',
    };
    store.nutrition_assessments.push(assessment);
    saveStore(store);
    return { assessment } as T;
  }

  const followUpPatch = pathname.match(/^\/api\/follow-ups\/(\d+)$/);
  if (followUpPatch && method === 'PATCH') {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const fid = Number(followUpPatch[1]);
    const fu = store.follow_ups.find((f) => f.id === fid);
    if (!fu) throw makeError('Follow-up not found.', 404);
    fu.status = body.status;
    if (body.resolution_notes !== undefined) fu.resolution_notes = String(body.resolution_notes);
    saveStore(store);
    return { follow_up: fu } as T;
  }

  // FOODS & RECIPES
  if (pathname === '/api/foods' && method === 'GET') {
    const search = (qp.get('search') || '').trim().toLowerCase();
    const category = (qp.get('category') || '').trim();
    const status = (qp.get('verification_status') || '').trim();
    const foods = store.foods.filter((f) => {
      if (category && category !== 'All' && f.category !== category) return false;
      if (status && status !== 'All' && f.verification_status !== status) return false;
      if (search && !f.name.toLowerCase().includes(search) && !f.local_name.toLowerCase().includes(search) && !f.region.toLowerCase().includes(search)) return false;
      return true;
    });
    return { foods } as T;
  }

  if (pathname === '/api/foods' && method === 'POST') {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const created: StaticFood = {
      id: nextId(store.foods),
      name: String(body.name || '').trim(),
      local_name: String(body.local_name || '').trim(),
      category: String(body.category || 'Cereals & Millets').trim(),
      region: String(body.region || 'Pan-Indian').trim(),
      reference_qty_g: Number(body.reference_qty_g || 100),
      calories_kcal: Number(body.calories_kcal || 0),
      protein_g: Number(body.protein_g || 0),
      carbs_g: Number(body.carbs_g || 0),
      fat_g: Number(body.fat_g || 0),
      fibre_g: body.fibre_g !== '' && body.fibre_g !== null && body.fibre_g !== undefined ? Number(body.fibre_g) : null,
      calcium_mg: body.calcium_mg !== '' && body.calcium_mg !== null && body.calcium_mg !== undefined ? Number(body.calcium_mg) : null,
      iron_mg: body.iron_mg !== '' && body.iron_mg !== null && body.iron_mg !== undefined ? Number(body.iron_mg) : null,
      vitamin_a_mcg: null,
      vitamin_c_mg: null,
      estimated_cost_inr: Number(body.estimated_cost_inr || 0),
      allergen_tags: JSON.stringify(
        Array.isArray(body.allergen_tags) ? body.allergen_tags : String(body.allergen_tags || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
      ),
      age_min_months: Number(body.age_min_months || 6),
      source_name: String(body.source_name || 'Local Worker Custom Entry').trim(),
      source_url: String(body.source_url || '').trim(),
      dataset_version: String(body.dataset_version || '1.0').trim(),
      verification_status: body.verification_status || 'custom_entry',
    };
    store.foods.push(created);
    saveStore(store);
    return { food: created } as T;
  }

  const foodIdMatch = pathname.match(/^\/api\/foods\/(\d+)$/);
  if (foodIdMatch) {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const fid = Number(foodIdMatch[1]);
    const idx = store.foods.findIndex((f) => f.id === fid);
    if (idx === -1) throw makeError('Food item not found.', 404);
    if (method === 'PUT') {
      store.foods[idx] = {
        ...store.foods[idx],
        ...body,
        allergen_tags: Array.isArray(body.allergen_tags)
          ? JSON.stringify(body.allergen_tags)
          : typeof body.allergen_tags === 'string'
          ? JSON.stringify(body.allergen_tags.split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean))
          : store.foods[idx].allergen_tags,
      };
      store.recipes = store.recipes.map((r) => computeRecipeMacros(r, store.foods));
      saveStore(store);
      return { food: store.foods[idx] } as T;
    }
    if (method === 'DELETE') {
      store.foods.splice(idx, 1);
      saveStore(store);
      return { message: 'Food item deleted.' } as T;
    }
  }

  if (pathname === '/api/foods/template' && method === 'GET') {
    return [
      'name,local_name,category,region,reference_qty_g,calories_kcal,protein_g,carbs_g,fat_g,fibre_g,calcium_mg,iron_mg,vitamin_a_mcg,vitamin_c_mg,estimated_cost_inr,allergen_tags,age_min_months,source_name,source_url,dataset_version,verification_status',
      'Amaranth Leaves,Chaulai / Dantu Soppu,Leafy & Other Vegetables,Pan-Indian,100,31,3.3,2.3,0.3,4.4,330,3.9,255,83,5.0,,7,ICMR-NIN IFCT Sample,https://www.nin.res.in/ifct.html,2026.1,verified_reference',
    ].join('\n') as T;
  }

  if (pathname === '/api/foods/import/preview' && method === 'POST') {
    const fd = options.body instanceof FormData ? options.body : null;
    const file = fd?.get('file') as File | null;
    if (!file) throw makeError('Please upload a .csv or .xlsx dataset file.', 400);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const validRows = rawRows.map((r) => ({
      name: String(r.name || '').trim(),
      local_name: String(r.local_name || '').trim(),
      category: String(r.category || 'Cereals & Millets').trim(),
      region: String(r.region || 'Pan-Indian').trim(),
      reference_qty_g: Number(r.reference_qty_g || 100),
      calories_kcal: Number(r.calories_kcal || 0),
      protein_g: Number(r.protein_g || 0),
      carbs_g: Number(r.carbs_g || 0),
      fat_g: Number(r.fat_g || 0),
      fibre_g: r.fibre_g !== '' ? Number(r.fibre_g) : null,
      calcium_mg: r.calcium_mg !== '' ? Number(r.calcium_mg) : null,
      iron_mg: r.iron_mg !== '' ? Number(r.iron_mg) : null,
      estimated_cost_inr: Number(r.estimated_cost_inr || 0),
      allergen_tags: String(r.allergen_tags || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
      age_min_months: Number(r.age_min_months || 6),
      source_name: String(r.source_name || 'Imported Local Dataset'),
      verification_status: 'verified_reference',
    })).filter((r) => r.name);
    return { file_name: file.name, total_rows: rawRows.length, valid_count: validRows.length, error_count: 0, valid_rows: validRows, errors: [] } as T;
  }

  if (pathname === '/api/foods/import/confirm' && method === 'POST') {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    for (const r of rows) {
      store.foods.push({
        id: nextId(store.foods),
        name: String(r.name),
        local_name: String(r.local_name || ''),
        category: String(r.category || 'Cereals & Millets'),
        region: String(r.region || 'Pan-Indian'),
        reference_qty_g: Number(r.reference_qty_g || 100),
        calories_kcal: Number(r.calories_kcal || 0),
        protein_g: Number(r.protein_g || 0),
        carbs_g: Number(r.carbs_g || 0),
        fat_g: Number(r.fat_g || 0),
        fibre_g: r.fibre_g ?? null,
        calcium_mg: r.calcium_mg ?? null,
        iron_mg: r.iron_mg ?? null,
        vitamin_a_mcg: null,
        vitamin_c_mg: null,
        estimated_cost_inr: Number(r.estimated_cost_inr || 0),
        allergen_tags: JSON.stringify(r.allergen_tags || []),
        age_min_months: Number(r.age_min_months || 6),
        source_name: String(r.source_name || body.source_name || 'Imported Dataset'),
        source_url: String(body.source_url || ''),
        dataset_version: String(body.dataset_version || '1.0'),
        verification_status: 'verified_reference',
      });
    }
    saveStore(store);
    return { imported_count: rows.length, message: `Successfully imported ${rows.length} food records.` } as T;
  }

  if (pathname === '/api/recipes' && method === 'GET') {
    const search = (qp.get('search') || '').trim().toLowerCase();
    const category = (qp.get('category') || '').trim();
    const recipes = store.recipes.filter((r) => {
      if (category && category !== 'All' && r.category !== category) return false;
      if (search && !r.title.toLowerCase().includes(search)) return false;
      return true;
    });
    return { recipes } as T;
  }

  if (pathname === '/api/recipes' && method === 'POST') {
    if (user.role === 'parent') throw makeError('Worker or Admin role required.', 403);
    const created = computeRecipeMacros(
      {
        id: nextId(store.recipes),
        title: String(body.title || '').trim(),
        category: String(body.category || 'Main Meal').trim(),
        region: String(body.region || 'Pan-Indian').trim(),
        age_group_label: String(body.age_group_label || '1–6 years').trim(),
        age_min_months: Number(body.age_min_months || 6),
        serving_size_g: 0,
        servings_count: Number(body.servings_count || 1),
        prep_time_mins: Number(body.prep_time_mins || 20),
        dietary_tags: Array.isArray(body.dietary_tags) ? body.dietary_tags : String(body.dietary_tags || '').split(',').map((s) => s.trim()).filter(Boolean),
        allergen_tags: [],
        instructions: Array.isArray(body.instructions) ? body.instructions : String(body.instructions || '').split('\n').map((s) => s.trim()).filter(Boolean),
        image_path: '',
        is_public: body.is_public === false ? 0 : 1,
        total_calories_kcal: 0,
        total_protein_g: 0,
        total_carbs_g: 0,
        total_fat_g: 0,
        total_fibre_g: null,
        total_calcium_mg: null,
        total_iron_mg: null,
        estimated_cost_inr: 0,
        ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
      },
      store.foods
    );
    store.recipes.unshift(created);
    saveStore(store);
    return { recipe: created } as T;
  }

  const recDelMatch = pathname.match(/^\/api\/recipes\/(\d+)$/);
  if (recDelMatch && method === 'DELETE') {
    const rid = Number(recDelMatch[1]);
    store.recipes = store.recipes.filter((r) => r.id !== rid);
    saveStore(store);
    return { message: 'Recipe deleted.' } as T;
  }

  // MEAL PLANNER
  if (pathname === '/api/meal-plans/generate' && method === 'POST') {
    const ageMonths = Number(body.age_months || 24);
    const slots: Array<'breakfast' | 'morning_snack' | 'lunch' | 'evening_snack' | 'dinner'> = [
      'breakfast',
      'morning_snack',
      'lunch',
      'evening_snack',
      'dinner',
    ];
    const usedIds: number[] = [];
    const items = slots.map((slot) => {
      const item = generateSlotStatic(
        store,
        {
          age_months: ageMonths,
          dietary_preference: body.dietary_preference || 'vegetarian',
          regional_preference: body.regional_preference || 'Pan-Indian',
          allergies: Array.isArray(body.allergies) ? body.allergies : [],
          available_ingredients: Array.isArray(body.available_ingredients) ? body.available_ingredients : [],
          daily_budget_inr: Number(body.daily_budget_inr || 35),
        },
        slot,
        usedIds
      );
      if (item.recipe_id) usedIds.push(item.recipe_id);
      return item;
    });
    const totals = items.reduce(
      (acc, it) => ({
        calories_kcal: Math.round((acc.calories_kcal + it.calories_kcal) * 10) / 10,
        protein_g: Math.round((acc.protein_g + it.protein_g) * 10) / 10,
        carbs_g: Math.round((acc.carbs_g + it.carbs_g) * 10) / 10,
        fat_g: Math.round((acc.fat_g + it.fat_g) * 10) / 10,
        calcium_mg: it.micronutrients.calcium_mg !== null ? Math.round(((acc.calcium_mg ?? 0) + it.micronutrients.calcium_mg) * 10) / 10 : acc.calcium_mg,
        iron_mg: it.micronutrients.iron_mg !== null ? Math.round(((acc.iron_mg ?? 0) + it.micronutrients.iron_mg) * 10) / 10 : acc.iron_mg,
        estimated_cost_inr: Math.round((acc.estimated_cost_inr + it.estimated_cost_inr) * 100) / 100,
      }),
      { calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, calcium_mg: null as number | null, iron_mg: null as number | null, estimated_cost_inr: 0 }
    );
    return {
      reference: getAgeNutritionReference(ageMonths),
      items,
      totals,
      engine_notes: 'Generated using a transparent rule-based Indian meal recommendation engine. Not a medical therapeutic diet.',
    } as T;
  }

  if (pathname === '/api/meal-plans/regenerate-slot' && method === 'POST') {
    const item = generateSlotStatic(
      store,
      {
        age_months: Number(body.age_months || 24),
        dietary_preference: body.dietary_preference || 'vegetarian',
        regional_preference: body.regional_preference || 'Pan-Indian',
        allergies: Array.isArray(body.allergies) ? body.allergies : [],
        available_ingredients: Array.isArray(body.available_ingredients) ? body.available_ingredients : [],
        daily_budget_inr: Number(body.daily_budget_inr || 35),
      },
      body.meal_slot,
      Array.isArray(body.exclude_recipe_ids) ? body.exclude_recipe_ids.map(Number) : []
    );
    return { item } as T;
  }

  if (pathname === '/api/meal-plans/replace-ingredient' && method === 'POST') {
    const newFood = store.foods.find((f) => f.id === Number(body.new_food_item_id));
    if (!newFood) throw makeError('Replacement food item not found.', 404);
    const updatedIngredients = body.slot_item.ingredients.map((ing: any) =>
      ing.food_item_id === Number(body.replace_food_item_id)
        ? { food_item_id: newFood.id, name: newFood.name, quantity_g: ing.quantity_g, unit_label: `${ing.quantity_g} g` }
        : ing
    );
    let cal = 0, prot = 0, carbs = 0, fat = 0, cost = 0;
    for (const ing of updatedIngredients) {
      const f = store.foods.find((x) => x.id === ing.food_item_id);
      if (!f) continue;
      const ratio = ing.quantity_g / (f.reference_qty_g || 100);
      cal += f.calories_kcal * ratio;
      prot += f.protein_g * ratio;
      carbs += f.carbs_g * ratio;
      fat += f.fat_g * ratio;
      cost += f.estimated_cost_inr * ratio;
    }
    return {
      item: {
        ...body.slot_item,
        meal_name: `${body.slot_item.meal_name} (Custom: +${newFood.name})`,
        ingredients: updatedIngredients,
        calories_kcal: Math.round(cal * 10) / 10,
        protein_g: Math.round(prot * 10) / 10,
        carbs_g: Math.round(carbs * 10) / 10,
        fat_g: Math.round(fat * 10) / 10,
        estimated_cost_inr: Math.round(cost * 100) / 100,
      },
    } as T;
  }

  if (pathname === '/api/meal-plans' && method === 'GET') {
    let list = store.meal_plans;
    if (user.role === 'parent') {
      const linked = new Set(store.parent_child_links.filter((l) => l.parent_user_id === user.id).map((l) => l.child_id));
      list = list.filter((p) => linked.has(Number(p.child_id)));
    }
    return { meal_plans: list } as T;
  }

  if (pathname === '/api/meal-plans' && method === 'POST') {
    const id = nextId(store.meal_plans);
    const ch = body.child_id ? store.children.find((c) => c.id === Number(body.child_id)) : undefined;
    const totals = body.totals || {};
    store.meal_plans.unshift({
      id,
      child_id: body.child_id ? Number(body.child_id) : null,
      child_name: ch?.full_name || null,
      child_code: ch?.child_code || null,
      plan_title: String(body.plan_title || 'Daily Meal Plan'),
      target_age_months: Number(body.target_age_months || 24),
      dietary_preference: String(body.dietary_preference || 'vegetarian'),
      regional_preference: String(body.regional_preference || 'Pan-Indian'),
      allergies_excluded: body.allergies_excluded || [],
      daily_budget_inr: Number(body.daily_budget_inr || 35),
      total_estimated_cost_inr: Number(totals.estimated_cost_inr || 0),
      total_calories_kcal: Number(totals.calories_kcal || 0),
      total_protein_g: Number(totals.protein_g || 0),
      total_carbs_g: Number(totals.carbs_g || 0),
      total_fat_g: Number(totals.fat_g || 0),
      total_calcium_mg: totals.calcium_mg ?? null,
      total_iron_mg: totals.iron_mg ?? null,
      nutrition_target_note: body.nutrition_target_note || '',
      engine_notes: body.engine_notes || '',
      created_at: now,
      items: body.items || [],
    });
    saveStore(store);
    return { id, message: 'Meal plan saved successfully.' } as T;
  }

  const mpDelMatch = pathname.match(/^\/api\/meal-plans\/(\d+)$/);
  if (mpDelMatch && method === 'DELETE') {
    const id = Number(mpDelMatch[1]);
    store.meal_plans = store.meal_plans.filter((p) => Number(p.id) !== id);
    saveStore(store);
    return { message: 'Meal plan deleted.' } as T;
  }

  // DISTRIBUTIONS, REPORTS, NOTIFICATIONS
  if (pathname === '/api/distributions' && method === 'GET') {
    const enriched = store.meal_distributions.map((d) => {
      const ch = store.children.find((c) => c.id === Number(d.child_id));
      const ct = store.centres.find((c) => c.id === Number(d.centre_id));
      return { ...d, child_name: ch?.full_name || '', child_code: ch?.child_code || '', centre_name: ct?.name || '' };
    });
    return { distributions: enriched } as T;
  }

  if (pathname === '/api/distributions' && method === 'POST') {
    const ch = store.children.find((c) => c.id === Number(body.child_id));
    if (!ch) throw makeError('Child not found.', 404);
    const created = {
      id: nextId(store.meal_distributions),
      distribution_date: String(body.distribution_date || todayIso),
      centre_id: ch.centre_id,
      child_id: ch.id,
      meal_type: body.meal_type,
      menu_item: String(body.menu_item || ''),
      quantity_served: String(body.quantity_served || ''),
      attendance_status: body.attendance_status || 'present',
      notes: String(body.notes || ''),
    };
    store.meal_distributions.unshift(created);
    saveStore(store);
    return { distribution: created } as T;
  }

  const distDelMatch = pathname.match(/^\/api\/distributions\/(\d+)$/);
  if (distDelMatch && method === 'DELETE') {
    const id = Number(distDelMatch[1]);
    store.meal_distributions = store.meal_distributions.filter((d) => Number(d.id) !== id);
    saveStore(store);
    return { message: 'Distribution entry removed.' } as T;
  }

  if (pathname === '/api/reports/summary' && method === 'GET') {
    const growth_records = store.growth_records.map((g) => {
      const ch = store.children.find((c) => c.id === g.child_id);
      const ct = ch ? store.centres.find((c) => c.id === ch.centre_id) : undefined;
      return { ...g, child_code: ch?.child_code || '', full_name: ch?.full_name || '', gender: ch?.gender || 'male', centre_name: ct?.name || '' };
    });
    const follow_ups = store.follow_ups.map((f) => {
      const ch = store.children.find((c) => c.id === f.child_id);
      const ct = ch ? store.centres.find((c) => c.id === ch.centre_id) : undefined;
      return { ...f, child_code: ch?.child_code || '', full_name: ch?.full_name || '', centre_name: ct?.name || '' };
    });
    const centre_stats = store.centres.map((ct) => ({
      id: ct.id,
      code: ct.code,
      name: ct.name,
      district: ct.district,
      capacity: ct.capacity,
      enrolled_children: store.children.filter((c) => c.is_active && c.centre_id === ct.id).length,
      follow_up_children: store.follow_ups.filter((f) => {
        const ch = store.children.find((c) => c.id === f.child_id);
        return ch && ch.centre_id === ct.id && (f.status === 'pending' || f.status === 'scheduled');
      }).length,
    }));
    return { growth_records, follow_ups, distribution_summary: [], centre_stats } as T;
  }

  if (pathname === '/api/notifications' && method === 'GET') {
    const list = store.notifications
      .filter((n) => Number(n.user_id) === user.id)
      .map((n) => {
        const ch = n.child_id ? store.children.find((c) => c.id === Number(n.child_id)) : undefined;
        return { ...n, child_name: ch?.full_name || null, child_code: ch?.child_code || null };
      });
    return { notifications: list } as T;
  }

  const notifReadMatch = pathname.match(/^\/api\/notifications\/(\d+)\/read$/);
  if (notifReadMatch && method === 'PATCH') {
    const n = store.notifications.find((x) => Number(x.id) === Number(notifReadMatch[1]) && Number(x.user_id) === user.id);
    if (n) n.is_read = 1;
    saveStore(store);
    return { message: 'Notification marked as read.' } as T;
  }

  if (pathname === '/api/notifications/read-all' && method === 'PATCH') {
    store.notifications.forEach((n) => {
      if (Number(n.user_id) === user.id) n.is_read = 1;
    });
    saveStore(store);
    return { message: 'All notifications marked as read.' } as T;
  }

  // ADMIN ENDPOINTS
  if (pathname === '/api/admin/overview' && method === 'GET') {
    if (user.role !== 'admin') throw makeError('Administrator role required.', 403);
    return {
      users: store.users.map(({ password_hash: _p, ...u }) => ({
        ...u,
        centre_name: store.centres.find((c) => c.id === u.centre_id)?.name || null,
      })),
      parent_child_links: store.parent_child_links.map((l) => ({
        ...l,
        parent_name: store.users.find((u) => u.id === l.parent_user_id)?.full_name || '',
        child_name: store.children.find((c) => c.id === l.child_id)?.full_name || '',
        child_code: store.children.find((c) => c.id === l.child_id)?.child_code || '',
      })),
      datasets: store.datasets,
      settings: store.settings,
      feedback: store.contact_feedback,
      audit_logs: store.audit_logs,
    } as T;
  }

  if (pathname === '/api/admin/centres' && method === 'POST') {
    if (user.role !== 'admin') throw makeError('Administrator role required.', 403);
    const id = nextId(store.centres);
    store.centres.push({
      id,
      code: String(body.code),
      name: String(body.name),
      district: String(body.district),
      state: String(body.state),
      village_ward: String(body.village_ward),
      address: String(body.address),
      capacity: Number(body.capacity || 40),
      contact_phone: String(body.contact_phone || ''),
      worker_in_charge: String(body.worker_in_charge || ''),
      is_active: 1,
    });
    saveStore(store);
    return { id } as T;
  }

  if (pathname === '/api/admin/users' && method === 'POST') {
    if (user.role !== 'admin') throw makeError('Administrator role required.', 403);
    const id = nextId(store.users);
    store.users.push({
      id,
      full_name: String(body.full_name),
      email: String(body.email).toLowerCase(),
      phone: String(body.phone || ''),
      password_hash: hashStaticPassword(String(body.password)),
      role: body.role,
      centre_id: body.centre_id ? Number(body.centre_id) : null,
      is_active: 1,
      created_at: now,
    });
    saveStore(store);
    return { id } as T;
  }

  const adminUserPatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
  if (adminUserPatch && method === 'PATCH') {
    if (user.role !== 'admin') throw makeError('Administrator role required.', 403);
    const target = store.users.find((u) => u.id === Number(adminUserPatch[1]));
    if (target) {
      if (body.role) target.role = body.role;
      if (body.is_active !== undefined) target.is_active = body.is_active ? 1 : 0;
      if (body.centre_id !== undefined) target.centre_id = body.centre_id ? Number(body.centre_id) : null;
      saveStore(store);
    }
    return { message: 'User updated.' } as T;
  }

  if (pathname === '/api/admin/parent-links' && method === 'POST') {
    const id = nextId(store.parent_child_links);
    store.parent_child_links.push({
      id,
      parent_user_id: Number(body.parent_user_id),
      child_id: Number(body.child_id),
      relationship_type: String(body.relationship_type || 'Parent / Guardian'),
    });
    saveStore(store);
    return { message: 'Parent linked to child successfully.' } as T;
  }

  const linkDelMatch = pathname.match(/^\/api\/admin\/parent-links\/(\d+)$/);
  if (linkDelMatch && method === 'DELETE') {
    const id = Number(linkDelMatch[1]);
    store.parent_child_links = store.parent_child_links.filter((l) => l.id !== id);
    saveStore(store);
    return { message: 'Parent link removed.' } as T;
  }

  if (pathname === '/api/admin/settings' && method === 'PUT') {
    const s = store.settings.find((x) => x.key === body.key);
    if (s) s.value = String(body.value);
    saveStore(store);
    return { message: 'Setting saved.' } as T;
  }

  if (pathname === '/api/admin/backup' && method === 'GET') {
    return JSON.stringify(store, null, 2) as T;
  }

  throw makeError(`Endpoint ${pathname} not found.`, 404);
}
