import { getDb } from './schema.ts';
import { hashPassword } from '../core/auth.ts';
import { evaluateGrowth } from '../services/whoGrowth.ts';
import { recalculateRecipeNutrition } from '../services/mealPlanner.ts';

export function seedDatabaseIfEmpty() {
  const db = getDb();
  const userCount = (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
  if (userCount > 0) {
    return;
  }

  // 1. Anganwadi Centres
  const insertCentre = db.prepare(
    `INSERT INTO anganwadi_centres (code, name, district, state, village_ward, address, capacity, contact_phone, worker_in_charge)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const c1 = insertCentre.run(
    'AWC-KA-014',
    'Nandini Anganwadi Centre',
    'Mysuru',
    'Karnataka',
    'Hootagalli Ward 4',
    'Near Government Primary School, Hootagalli, Mysuru 570018',
    45,
    '9845011223',
    'Kavitha Rao'
  ).lastInsertRowid as number;

  const c2 = insertCentre.run(
    'AWC-MH-027',
    'Savitribai Phule Balwadi Kendra',
    'Pune',
    'Maharashtra',
    'Kothrud Sector B',
    'Lane 3, Mahatma Society Road, Kothrud, Pune 411038',
    40,
    '9822044556',
    'Sunita Deshmukh'
  ).lastInsertRowid as number;

  const c3 = insertCentre.run(
    'AWC-UP-009',
    'Arogya Sishu Kendra',
    'Varanasi',
    'Uttar Pradesh',
    'Sarnath Block 2',
    'Panchayat Bhavan Compound, Sarnath, Varanasi 221007',
    50,
    '9415077889',
    'Meena Kumari'
  ).lastInsertRowid as number;

  // 2. Demo Users (Credentials documented in README.md — NOT shown on public login page)
  const insertUser = db.prepare(
    `INSERT INTO users (full_name, email, phone, password_hash, role, centre_id)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const adminId = insertUser.run(
    'Dr. Ananya Sharma',
    'admin@anganwadi.local',
    '9800000001',
    hashPassword('Admin@123'),
    'admin',
    null
  ).lastInsertRowid as number;

  const workerId = insertUser.run(
    'Kavitha Rao',
    'worker@anganwadi.local',
    '9845011223',
    hashPassword('Worker@123'),
    'worker',
    c1
  ).lastInsertRowid as number;

  const worker2Id = insertUser.run(
    'Sunita Deshmukh',
    'worker2@anganwadi.local',
    '9822044556',
    hashPassword('Worker@123'),
    'worker',
    c2
  ).lastInsertRowid as number;

  const parentId = insertUser.run(
    'Lakshmi Devi',
    'parent@anganwadi.local',
    '9900112233',
    hashPassword('Parent@123'),
    'parent',
    c1
  ).lastInsertRowid as number;

  // 3. Demonstration Indian Food Composition Items (clearly marked demonstration_data / reference citations)
  const insertFood = db.prepare(
    `INSERT INTO food_items (
      name, local_name, category, region, reference_qty_g,
      calories_kcal, protein_g, carbs_g, fat_g, fibre_g, calcium_mg, iron_mg, vitamin_a_mcg, vitamin_c_mg,
      estimated_cost_inr, allergen_tags, age_min_months, source_name, source_url, dataset_version, verification_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const foods: Array<[string, string, string, string, number, number, number, number, number, number | null, number | null, number | null, number | null, number | null, number, string[], number, string, string, string, string]> = [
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

  const foodIds: Record<string, number> = {};
  for (const f of foods) {
    const id = insertFood.run(
      f[0], f[1], f[2], f[3], f[4],
      f[5], f[6], f[7], f[8], f[9], f[10], f[11], f[12], f[13],
      f[14], JSON.stringify(f[15]), f[16], f[17], f[18], f[19], f[20]
    ).lastInsertRowid as number;
    foodIds[f[0]] = id;
  }

  db.prepare(
    `INSERT INTO dataset_sources (dataset_name, source_name, source_url, dataset_version, file_name, record_count, verification_status, imported_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'Initial Indian Complementary & Anganwadi Food Reference Seed',
    'ICMR-NIN Indian Food Composition Tables (Demonstration Alignment)',
    'https://www.nin.res.in/ifct.html',
    '2026.1-demo',
    'seed_indian_foods.json',
    foods.length,
    'demonstration_data',
    adminId
  );

  // 4. Seed Healthy Indian Recipes with ingredient links (nutrients calculated dynamically)
  const insertRecipe = db.prepare(
    `INSERT INTO recipes (title, category, region, age_group_label, age_min_months, servings_count, prep_time_mins, dietary_tags, instructions, image_path, is_public, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertIng = db.prepare(
    `INSERT INTO recipe_ingredients (recipe_id, food_item_id, quantity_g, unit_label, notes)
     VALUES (?, ?, ?, ?, ?)`
  );

  const recipesData: Array<{
    title: string;
    category: string;
    region: string;
    age_group_label: string;
    age_min_months: number;
    prep_time_mins: number;
    dietary_tags: string[];
    image_path: string;
    instructions: string[];
    ingredients: Array<[string, number, string]>;
  }> = [
    {
      title: 'Ragi Banana Malt Porridge',
      category: 'Breakfast',
      region: 'South India',
      age_group_label: '6 months – 6 years',
      age_min_months: 6,
      prep_time_mins: 15,
      dietary_tags: ['vegetarian', 'iron_rich', 'calcium_rich'],
      image_path: '/src/assets/images/recipe_ragi_porridge_1796549053402.jpg',
      instructions: [
        'Dry-roast 25 g ragi flour in a clean pan on low flame until aromatic.',
        'Whisk smoothly in 120 ml water without lumps and cook for 5 minutes while stirring.',
        'Remove from heat, mash 50 g ripe banana thoroughly, and fold in 3 g ghee before serving warm.',
      ],
      ingredients: [
        ['Finger Millet (Ragi Flour)', 25, '2 tbsp'],
        ['Ripe Banana', 50, '1/2 medium banana'],
        ['Cow Ghee', 3, '1/2 tsp'],
      ],
    },
    {
      title: 'Moong Dal Vegetable Khichdi with Curd',
      category: 'Main Meal',
      region: 'Pan-Indian',
      age_group_label: '6 months – 6 years',
      age_min_months: 7,
      prep_time_mins: 25,
      dietary_tags: ['vegetarian', 'protein_rich', 'easy_digest'],
      image_path: '/src/assets/images/recipe_khichdi_bowl_1796549053642.jpg',
      instructions: [
        'Wash 30 g parboiled rice and 20 g yellow moong dal thoroughly.',
        'Pressure cook with finely chopped carrot (25 g), spinach (20 g), and a pinch of turmeric for 4 whistles.',
        'Mash softly according to the child’s age, finish with 4 g ghee, and serve with 40 g fresh curd.',
      ],
      ingredients: [
        ['Parboiled Rice', 30, '2 tbsp'],
        ['Yellow Moong Dal (Split)', 20, '1.5 tbsp'],
        ['Carrot', 25, '2 tbsp diced'],
        ['Spinach (Palak)', 20, 'handful'],
        ['Cow Ghee', 4, '1 tsp'],
        ['Fresh Curd (Dahi)', 40, '3 tbsp'],
      ],
    },
    {
      title: 'Palak Paneer Soft Roti Meal',
      category: 'Main Meal',
      region: 'North India',
      age_group_label: '1 – 6 years',
      age_min_months: 10,
      prep_time_mins: 25,
      dietary_tags: ['vegetarian', 'calcium_rich', 'protein_rich'],
      image_path: '',
      instructions: [
        'Blanch and puree 40 g spinach with 15 g tomato and cumin.',
        'Simmer with 30 g crumbled fresh paneer and 3 g ghee for 5 minutes.',
        'Serve warm alongside 1 soft whole wheat chapati (30 g atta) torn into bite-sized pieces.',
      ],
      ingredients: [
        ['Whole Wheat Flour (Atta)', 30, '1 medium roti'],
        ['Spinach (Palak)', 40, '1/2 cup'],
        ['Paneer (Cottage Cheese)', 30, '30 g cubes'],
        ['Tomato', 15, '1/4 small'],
        ['Cow Ghee', 3, '1/2 tsp'],
      ],
    },
    {
      title: 'Vegetable Poha with Crushed Groundnut',
      category: 'Breakfast',
      region: 'West India',
      age_group_label: '1 – 6 years',
      age_min_months: 12,
      prep_time_mins: 15,
      dietary_tags: ['vegetarian', 'iron_rich'],
      image_path: '',
      instructions: [
        'Rinse 35 g thick poha gently and drain excess water.',
        'Sauté finely diced carrot (20 g) with mustard seeds and turmeric in 3 g ghee.',
        'Fold in soaked poha and 10 g finely powdered roasted groundnuts; steam for 2 minutes.',
      ],
      ingredients: [
        ['Flattened Rice (Poha)', 35, '1/3 cup'],
        ['Carrot', 20, '2 tbsp'],
        ['Roasted Groundnut (Crushed)', 10, '1 tbsp crushed'],
        ['Cow Ghee', 3, '1/2 tsp'],
      ],
    },
    {
      title: 'Masoor Dal Pumpkin Rice Bowl',
      category: 'Main Meal',
      region: 'East India',
      age_group_label: '7 months – 6 years',
      age_min_months: 7,
      prep_time_mins: 25,
      dietary_tags: ['vegetarian', 'iron_rich', 'vitamin_a_rich'],
      image_path: '',
      instructions: [
        'Simmer 25 g red masoor dal with 35 g diced yellow pumpkin until soft and creamy.',
        'Combine with 35 g well-cooked soft parboiled rice and 3 g ghee.',
        'Lightly mash pumpkin into the dal for natural sweetness and beta-carotene.',
      ],
      ingredients: [
        ['Parboiled Rice', 35, '1/3 cup'],
        ['Masoor Dal (Red Lentil)', 25, '2 tbsp'],
        ['Yellow Pumpkin', 35, '1/3 cup'],
        ['Cow Ghee', 3, '1/2 tsp'],
      ],
    },
    {
      title: 'Sattu Banana Energy Drink & Mash',
      category: 'Snack & Fruit',
      region: 'East India',
      age_group_label: '1 – 6 years',
      age_min_months: 12,
      prep_time_mins: 10,
      dietary_tags: ['vegetarian', 'protein_rich', 'no_cook'],
      image_path: '',
      instructions: [
        'Whisk 20 g roasted Bengal gram flour (sattu) with 10 g jaggery and warm water or milk.',
        'Mash 50 g ripe banana separately or serve alongside as a mid-morning energy snack.',
      ],
      ingredients: [
        ['Roasted Bengal Gram (Sattu)', 20, '2 tbsp'],
        ['Ripe Banana', 50, '1/2 banana'],
        ['Jaggery (Gud / Bella)', 10, '2 tsp'],
      ],
    },
    {
      title: 'Egg & Vegetable Suji Upma',
      category: 'Breakfast',
      region: 'South India',
      age_group_label: '1 – 6 years',
      age_min_months: 10,
      prep_time_mins: 18,
      dietary_tags: ['eggetarian', 'protein_rich'],
      image_path: '',
      instructions: [
        'Roast 30 g suji lightly and cook with finely grated carrot (20 g) and warm water.',
        'Scramble or dice 1 boiled egg (50 g) and fold gently into the warm soft upma with 3 g ghee.',
      ],
      ingredients: [
        ['Semolina (Suji / Rava)', 30, '3 tbsp'],
        ['Boiled Hen Egg', 50, '1 whole egg'],
        ['Carrot', 20, '2 tbsp'],
        ['Cow Ghee', 3, '1/2 tsp'],
      ],
    },
    {
      title: 'Ragi Til Jaggery Energy Laddu',
      category: 'Snack & Fruit',
      region: 'Pan-Indian',
      age_group_label: '1 – 6 years',
      age_min_months: 12,
      prep_time_mins: 15,
      dietary_tags: ['vegetarian', 'calcium_rich', 'iron_rich'],
      image_path: '',
      instructions: [
        'Roast 20 g ragi flour in 4 g ghee until fragrant; dry-roast and grind 10 g sesame seeds.',
        'Melt 12 g jaggery with a splash of water, mix in ragi and sesame powder, and roll into soft bite-sized laddus.',
      ],
      ingredients: [
        ['Finger Millet (Ragi Flour)', 20, '2 tbsp'],
        ['Sesame Seeds (Til)', 10, '1 tbsp'],
        ['Jaggery (Gud / Bella)', 12, '1 tbsp'],
        ['Cow Ghee', 4, '1 tsp'],
      ],
    },
    {
      title: 'Papaya & Guava Vitamin C Fruit Cup',
      category: 'Snack & Fruit',
      region: 'Pan-Indian',
      age_group_label: '9 months – 6 years',
      age_min_months: 9,
      prep_time_mins: 8,
      dietary_tags: ['vegetarian', 'vitamin_c_rich'],
      image_path: '',
      instructions: [
        'Wash, peel, and deseed ripe papaya (60 g) and soft ripe guava (40 g).',
        'Cut into soft small cubes or mash for younger toddlers to support iron absorption after meals.',
      ],
      ingredients: [
        ['Ripe Papaya', 60, '1/2 cup'],
        ['Guava', 40, '1/2 small guava'],
      ],
    },
    {
      title: 'Sweet Potato & Moong Dal Puree',
      category: 'Porridge & Complementary',
      region: 'Pan-Indian',
      age_group_label: '6 – 24 months',
      age_min_months: 6,
      prep_time_mins: 20,
      dietary_tags: ['vegetarian', 'vitamin_a_rich', 'complementary'],
      image_path: '',
      instructions: [
        'Boil 45 g peeled sweet potato and 15 g yellow moong dal until completely tender.',
        'Mash to a smooth consistency with 3 g ghee; thin with warm boiled water if needed for 6–8 month infants.',
      ],
      ingredients: [
        ['Sweet Potato', 45, '1/3 cup'],
        ['Yellow Moong Dal (Split)', 15, '1 tbsp'],
        ['Cow Ghee', 3, '1/2 tsp'],
      ],
    },
  ];

  const recipeIds: number[] = [];
  for (const r of recipesData) {
    const rid = insertRecipe.run(
      r.title,
      r.category,
      r.region,
      r.age_group_label,
      r.age_min_months,
      1,
      r.prep_time_mins,
      JSON.stringify(r.dietary_tags),
      JSON.stringify(r.instructions),
      r.image_path,
      1,
      workerId
    ).lastInsertRowid as number;
    for (const [foodName, qty, unit] of r.ingredients) {
      const fid = foodIds[foodName];
      if (fid) {
        insertIng.run(rid, fid, qty, unit, '');
      }
    }
    recalculateRecipeNutrition(rid);
    recipeIds.push(rid);
  }

  // 5. Seed Synthetic Demonstration Children (NO real children's personal data)
  const insertChild = db.prepare(
    `INSERT INTO children (
      child_code, full_name, date_of_birth, gender, parent_name, parent_phone,
      village_address, centre_id, registration_date, dietary_preference, allergies, notes, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const demoChildren: Array<[string, string, string, 'male' | 'female', string, string, string, number, string, 'vegetarian' | 'eggetarian' | 'non_vegetarian', string[], string]> = [
    ['AWC-2026-001', 'Aarav Gowda (Demo)', '2024-02-15', 'male', 'Lakshmi Devi', '9900112233', 'Hootagalli Ward 4, Mysuru', c1, '2025-06-10', 'vegetarian', [], 'Demonstration child profile linked to demo parent account.'],
    ['AWC-2026-002', 'Diya Nair (Demo)', '2023-06-20', 'female', 'Lakshmi Devi', '9900112233', 'Hootagalli Ward 4, Mysuru', c1, '2025-06-10', 'eggetarian', ['peanut'], 'Demonstration child profile with groundnut allergy note.'],
    ['AWC-2026-003', 'Vihaan Kulkarni (Demo)', '2022-09-12', 'male', 'Prakash Kulkarni', '9822100200', 'Kothrud Sector B, Pune', c2, '2025-07-04', 'vegetarian', [], 'Demonstration profile tracking steady catch-up growth.'],
    ['AWC-2026-004', 'Ananya Verma (Demo)', '2025-03-08', 'female', 'Rekha Verma', '9415112233', 'Sarnath Block 2, Varanasi', c3, '2025-11-15', 'vegetarian', [], 'Demonstration infant profile transitioning to soft complementary feeds.'],
    ['AWC-2026-005', 'Reyansh Patil (Demo)', '2021-11-28', 'male', 'Smita Patil', '9822998877', 'Kothrud Sector B, Pune', c2, '2025-04-22', 'eggetarian', [], 'Demonstration preschooler profile.'],
    ['AWC-2026-006', 'Kavya Shetty (Demo)', '2024-08-19', 'female', 'Ramesh Shetty', '9845776655', 'Hootagalli Ward 4, Mysuru', c1, '2025-09-01', 'vegetarian', ['milk'], 'Demonstration profile with dairy sensitivity note.'],
  ];

  const childIds: number[] = [];
  for (const ch of demoChildren) {
    const cid = insertChild.run(
      ch[0], ch[1], ch[2], ch[3], ch[4], ch[5], ch[6], ch[7], ch[8], ch[9],
      JSON.stringify(ch[10]), ch[11], workerId
    ).lastInsertRowid as number;
    childIds.push(cid);
  }

  // Link first 2 demo children to demo parent account
  const insertLink = db.prepare(
    'INSERT INTO parent_child_links (parent_user_id, child_id, relationship_type) VALUES (?, ?, ?)'
  );
  insertLink.run(parentId, childIds[0], 'Mother');
  insertLink.run(parentId, childIds[1], 'Mother');

  // 6. Seed Historical Growth Records evaluated strictly through WHO LMS service
  const insertGrowth = db.prepare(
    `INSERT INTO growth_records (
      child_id, measurement_date, age_months, weight_kg, height_cm, measurement_method,
      wfa_zscore, hfa_zscore, wfh_zscore, bmi, bmi_zscore,
      wfa_status, hfa_status, wfh_status, screening_summary, reference_standard_note, requires_follow_up, notes, recorded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertFollowUp = db.prepare(
    `INSERT INTO follow_ups (child_id, growth_record_id, reason, priority, due_date, status, resolution_notes, assigned_to)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const growthSamples: Array<{ idx: number; date: string; w: number; h: number; method: 'recumbent_length' | 'standing_height'; note: string }> = [
    { idx: 0, date: '2026-08-15', w: 12.1, h: 90.0, method: 'standing_height', note: 'Routine August screening' },
    { idx: 0, date: '2026-10-15', w: 12.6, h: 91.6, method: 'standing_height', note: 'Routine October screening' },
    { idx: 0, date: '2026-11-28', w: 12.9, h: 92.4, method: 'standing_height', note: 'Steady weight & height gain' },
    // Diya: moderate underweight screening flag to exercise follow-up alerts realistically
    { idx: 1, date: '2026-09-20', w: 11.4, h: 93.2, method: 'standing_height', note: 'Post-viral recovery check' },
    { idx: 1, date: '2026-11-25', w: 11.8, h: 94.6, method: 'standing_height', note: 'Improving appetite, follow-up continued' },
    // Vihaan
    { idx: 2, date: '2026-09-12', w: 15.6, h: 102.0, method: 'standing_height', note: 'Routine check' },
    { idx: 2, date: '2026-11-20', w: 16.2, h: 103.5, method: 'standing_height', note: 'Within expected WHO interval' },
    // Ananya (infant)
    { idx: 3, date: '2026-09-08', w: 9.2, h: 78.5, method: 'recumbent_length', note: 'Length board measurement' },
    { idx: 3, date: '2026-11-22', w: 9.8, h: 81.2, method: 'recumbent_length', note: 'Active complementary feeding' },
    // Reyansh
    { idx: 4, date: '2026-11-18', w: 18.0, h: 109.2, method: 'standing_height', note: 'Pre-school monthly screening' },
    // Kavya (underweight/stunting screening flag)
    { idx: 5, date: '2026-10-19', w: 9.1, h: 83.0, method: 'standing_height', note: 'Follow-up scheduled with ANM' },
    { idx: 5, date: '2026-11-29', w: 9.4, h: 84.1, method: 'standing_height', note: 'Slow positive weight gain' },
  ];

  for (const s of growthSamples) {
    const ch = demoChildren[s.idx];
    const evalRes = evaluateGrowth({
      gender: ch[3],
      dob: ch[2],
      measurementDate: s.date,
      weightKg: s.w,
      heightCm: s.h,
      measurementMethod: s.method,
    });
    const grId = insertGrowth.run(
      childIds[s.idx],
      s.date,
      evalRes.age_months,
      s.w,
      s.h,
      s.method,
      evalRes.wfa_zscore,
      evalRes.hfa_zscore,
      evalRes.wfh_zscore,
      evalRes.bmi,
      evalRes.bmi_zscore,
      evalRes.wfa_status,
      evalRes.hfa_status,
      evalRes.wfh_status,
      evalRes.screening_summary,
      evalRes.reference_standard_note,
      evalRes.requires_follow_up ? 1 : 0,
      s.note,
      workerId
    ).lastInsertRowid as number;

    if (evalRes.requires_follow_up && s.date.startsWith('2026-11')) {
      insertFollowUp.run(
        childIds[s.idx],
        grId,
        evalRes.screening_summary,
        (evalRes.wfa_zscore ?? 0) < -3 || (evalRes.wfh_zscore ?? 0) < -3 ? 'urgent_referral' : 'priority',
        '2026-12-15',
        'pending',
        'Review feeding frequency and refer to PHC/ANM for clinical check.',
        workerId
      );
    }
  }

  // 7. Seed Nutrition Assessments
  db.prepare(
    `INSERT INTO nutrition_assessments (
      child_id, assessment_date, dietary_notes, recorded_intake_summary,
      estimated_calories_kcal, estimated_protein_g, potential_gaps, recommended_food_groups,
      follow_up_suggestions, data_basis_note, assessed_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    childIds[1],
    '2026-11-26',
    'Child consumes morning rice gruel and mid-day khichdi; evening snack intake is irregular.',
    JSON.stringify({ meals_recorded: 3, egg_per_week: 2, dark_greens_per_week: 2 }),
    860,
    11.5,
    JSON.stringify(['Energy intake slightly below general 1110 kcal reference range', 'Irregular evening energy-dense snack']),
    JSON.stringify(['Pulses & Legumes', 'Seasonal Fruits', 'Energy-Dense Millets (Ragi)', 'Eggs (where accepted)']),
    'Offer an energy-dense evening snack (ragi-til laddu or banana-sattu mash) and schedule repeat weight check in 15 days.',
    'Assessment combines recorded growth screening indicators and worker-reported dietary intake recall. Height and weight alone do not measure blood micronutrients.',
    workerId
  );

  // 8. Seed Meal Distributions
  const insertDist = db.prepare(
    `INSERT INTO meal_distributions (distribution_date, centre_id, child_id, meal_type, menu_item, quantity_served, attendance_status, notes, recorded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const distRows: Array<[string, number, number, string, string, string, string]> = [
    ['2026-12-04', c1, childIds[0], 'breakfast', 'Ragi Banana Malt Porridge', '1 bowl (120 g)', 'present'],
    ['2026-12-04', c1, childIds[0], 'lunch', 'Moong Dal Vegetable Khichdi with Curd', '1 plate (180 g)', 'present'],
    ['2026-12-04', c1, childIds[1], 'breakfast', 'Ragi Banana Malt Porridge', '1 bowl (110 g)', 'present'],
    ['2026-12-04', c1, childIds[1], 'lunch', 'Moong Dal Vegetable Khichdi with Curd', '1 plate (160 g)', 'present'],
    ['2026-12-05', c1, childIds[0], 'lunch', 'Masoor Dal Pumpkin Rice Bowl', '1 plate (180 g)', 'present'],
    ['2026-12-05', c1, childIds[1], 'lunch', 'Masoor Dal Pumpkin Rice Bowl', '1 plate (160 g)', 'present'],
    ['2026-12-05', c1, childIds[5], 'take_home_ration', 'Ragi Flour & Moong Dal THR Pack', '500 g pack', 'take_home'],
    ['2026-12-05', c2, childIds[2], 'breakfast', 'Vegetable Poha with Crushed Groundnut', '1 bowl (150 g)', 'present'],
    ['2026-12-05', c2, childIds[4], 'lunch', 'Palak Paneer Soft Roti Meal', '1 plate (190 g)', 'present'],
  ];
  for (const d of distRows) {
    insertDist.run(d[0], d[1], d[2], d[3], d[4], d[5], d[6], 'Routine daily distribution', workerId);
  }

  // 9. Seed Notifications
  const insertNotif = db.prepare(
    'INSERT INTO notifications (user_id, child_id, category, title, message, is_read) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertNotif.run(
    workerId,
    childIds[1],
    'follow_up_alert',
    'Follow-up due for Diya Nair (Demo)',
    'Recent WHO screening indicator flagged weight-for-age below -2 SD. Schedule confirmatory review with ANM/PHC.',
    0
  );
  insertNotif.run(
    workerId,
    childIds[5],
    'measurement_due',
    'Monthly growth check approaching for Kavya Shetty (Demo)',
    'Next monthly height and weight screening measurement is due within 7 days.',
    0
  );
  insertNotif.run(
    parentId,
    childIds[1],
    'parent_update',
    'Updated meal suggestion for Diya Nair (Demo)',
    'Your Anganwadi worker recommends adding a nutrient-dense evening snack such as mashed banana with roasted sattu or ragi porridge.',
    0
  );
  insertNotif.run(
    parentId,
    childIds[0],
    'meal_reminder',
    'Aarav Gowda (Demo) monthly weighing reminder',
    'Please bring Aarav to Nandini Anganwadi Centre for routine December growth measurement.',
    0
  );
  insertNotif.run(
    adminId,
    null,
    'system',
    'Demonstration dataset initialized',
    'Local SQLite database seeded with 3 Anganwadi centres, 6 demonstration child profiles, and 30 Indian food records.',
    1
  );

  // 10. System Settings
  const insertSetting = db.prepare('INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)');
  insertSetting.run('centre_default_budget_inr', '35', 'Default daily supplementary meal budget target per child (INR)');
  insertSetting.run('measurement_reminder_days', '30', 'Days between routine child growth measurements');
  insertSetting.run('academic_prototype_banner', 'Academic & Local Prototype — WHO indicators are screening tools, not medical diagnoses.', 'Displayed safety notice');

  // Avoid unused warning
  void worker2Id;
  void recipeIds;
}
