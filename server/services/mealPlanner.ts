import { getDb } from '../db/schema.ts';

export interface FoodItemRow {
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
  verification_status: string;
}

export interface RecipeRow {
  id: number;
  title: string;
  category: string;
  region: string;
  age_group_label: string;
  age_min_months: number;
  serving_size_g: number;
  servings_count: number;
  prep_time_mins: number;
  dietary_tags: string;
  allergen_tags: string;
  instructions: string;
  image_path: string;
  total_calories_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_fibre_g: number | null;
  total_calcium_mg: number | null;
  total_iron_mg: number | null;
  estimated_cost_inr: number;
}

export interface AgeNutrientReference {
  age_bracket: string;
  energy_kcal: number;
  protein_g: number;
  calcium_mg: number;
  iron_mg: number;
  portion_scale: number;
  texture_guidance: string;
  safety_rules: string[];
  source_note: string;
}

/**
 * General reference energy & nutrient guidance by age group inspired by ICMR-NIN (2020) EAR/RDA summaries
 * for healthy complementary & preschool feeding. Clearly marked as general reference guidance, not a clinical prescription.
 */
export function getAgeNutritionReference(ageMonths: number): AgeNutrientReference {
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

export function recalculateRecipeNutrition(recipeId: number) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ri.quantity_g, f.*
       FROM recipe_ingredients ri
       JOIN food_items f ON f.id = ri.food_item_id
       WHERE ri.recipe_id = ?`
    )
    .all(recipeId) as Array<FoodItemRow & { quantity_g: number }>;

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

  for (const r of rows) {
    const ratio = r.quantity_g / (r.reference_qty_g || 100);
    totalWeight += r.quantity_g;
    calories += r.calories_kcal * ratio;
    protein += r.protein_g * ratio;
    carbs += r.carbs_g * ratio;
    fat += r.fat_g * ratio;
    cost += r.estimated_cost_inr * ratio;

    if (r.fibre_g !== null && r.fibre_g !== undefined) {
      fibreSum += r.fibre_g * ratio;
      fibreHas = true;
    }
    if (r.calcium_mg !== null && r.calcium_mg !== undefined) {
      calciumSum += r.calcium_mg * ratio;
      calciumHas = true;
    }
    if (r.iron_mg !== null && r.iron_mg !== undefined) {
      ironSum += r.iron_mg * ratio;
      ironHas = true;
    }
    try {
      const tags = JSON.parse(r.allergen_tags || '[]') as string[];
      tags.forEach((t) => allergenSet.add(t.toLowerCase()));
    } catch {
      // ignore malformed json
    }
  }

  db.prepare(
    `UPDATE recipes SET
      serving_size_g = ?,
      allergen_tags = ?,
      total_calories_kcal = ?,
      total_protein_g = ?,
      total_carbs_g = ?,
      total_fat_g = ?,
      total_fibre_g = ?,
      total_calcium_mg = ?,
      total_iron_mg = ?,
      estimated_cost_inr = ?,
      updated_at = datetime('now')
    WHERE id = ?`
  ).run(
    Math.round(totalWeight),
    JSON.stringify([...allergenSet]),
    Math.round(calories * 10) / 10,
    Math.round(protein * 10) / 10,
    Math.round(carbs * 10) / 10,
    Math.round(fat * 10) / 10,
    fibreHas ? Math.round(fibreSum * 10) / 10 : null,
    calciumHas ? Math.round(calciumSum * 10) / 10 : null,
    ironHas ? Math.round(ironSum * 10) / 10 : null,
    Math.round(cost * 100) / 100,
    recipeId
  );
}

export interface MealPlanRequestInput {
  child_id?: number | null;
  age_months: number;
  dietary_preference: 'vegetarian' | 'eggetarian' | 'non_vegetarian';
  regional_preference: string;
  allergies: string[];
  available_ingredients: string[];
  daily_budget_inr: number;
}

export interface GeneratedMealSlot {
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
  score_explanation: string;
}

const SLOT_CATEGORY_MAP: Record<GeneratedMealSlot['meal_slot'], string[]> = {
  breakfast: ['Breakfast', 'Porridge & Complementary'],
  morning_snack: ['Snack & Fruit', 'Porridge & Complementary'],
  lunch: ['Main Meal', 'Lunch & Dinner'],
  evening_snack: ['Snack & Fruit', 'Energy Dense Snack'],
  dinner: ['Main Meal', 'Lunch & Dinner', 'Porridge & Complementary'],
};

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((s) => String(s).toLowerCase().trim()) : [];
  } catch {
    return raw
      .split(',')
      .map((s) => s.toLowerCase().trim())
      .filter(Boolean);
  }
}

export function generateSlotRecommendation(
  input: MealPlanRequestInput,
  slot: GeneratedMealSlot['meal_slot'],
  excludeRecipeIds: number[] = []
): GeneratedMealSlot {
  const db = getDb();
  const ref = getAgeNutritionReference(input.age_months);
  const allergiesLower = input.allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);
  const availableLower = input.available_ingredients.map((a) => a.toLowerCase().trim()).filter(Boolean);
  const slotBudget = input.daily_budget_inr / 5;

  const recipes = db.prepare('SELECT * FROM recipes').all() as RecipeRow[];

  const scored = recipes
    .map((recipe) => {
      // Age safety filter
      if (recipe.age_min_months > input.age_months) return null;

      // Dietary filter
      const dTags = parseJsonArray(recipe.dietary_tags);
      if (input.dietary_preference === 'vegetarian' && (dTags.includes('egg') || dTags.includes('non_vegetarian'))) {
        return null;
      }
      if (input.dietary_preference === 'eggetarian' && dTags.includes('non_vegetarian')) {
        return null;
      }

      // Allergen exclusion filter
      const rAllergens = parseJsonArray(recipe.allergen_tags);
      const hasAllergen = allergiesLower.some(
        (al) => rAllergens.some((ra) => ra.includes(al) || al.includes(ra)) || recipe.title.toLowerCase().includes(al)
      );
      if (hasAllergen) return null;

      // Load ingredients
      const ingRows = db
        .prepare(
          `SELECT ri.food_item_id, ri.quantity_g, ri.unit_label, f.name, f.allergen_tags, f.age_min_months
           FROM recipe_ingredients ri
           JOIN food_items f ON f.id = ri.food_item_id
           WHERE ri.recipe_id = ?`
        )
        .all(recipe.id) as Array<{
        food_item_id: number;
        quantity_g: number;
        unit_label: string;
        name: string;
        allergen_tags: string;
        age_min_months: number;
      }>;

      // Double check ingredient-level allergens & infant age safety
      for (const ing of ingRows) {
        const ingAllergens = parseJsonArray(ing.allergen_tags);
        if (allergiesLower.some((al) => ingAllergens.includes(al) || ing.name.toLowerCase().includes(al))) {
          return null;
        }
        if (ing.age_min_months > input.age_months) {
          return null;
        }
      }

      let score = 50;
      const reasons: string[] = [];

      // Slot match
      const preferredCats = SLOT_CATEGORY_MAP[slot];
      if (preferredCats.includes(recipe.category)) {
        score += 25;
        reasons.push(`Matches ${slot.replace('_', ' ')} category`);
      }

      // Variety penalty
      if (excludeRecipeIds.includes(recipe.id)) {
        score -= 35;
      }

      // Regional match
      if (
        input.regional_preference === 'Pan-Indian' ||
        recipe.region.toLowerCase() === input.regional_preference.toLowerCase() ||
        recipe.region === 'Pan-Indian'
      ) {
        score += 18;
        reasons.push(`Fits ${input.regional_preference} preference`);
      }

      // Available ingredient match
      if (availableLower.length > 0) {
        const matchedIngs = ingRows.filter((ing) =>
          availableLower.some((avail) => ing.name.toLowerCase().includes(avail))
        );
        if (matchedIngs.length > 0) {
          score += matchedIngs.length * 14;
          reasons.push(`Uses ${matchedIngs.map((m) => m.name).join(', ')}`);
        }
      }

      // Nutrient density & budget scoring
      const scaledCost = Math.round(recipe.estimated_cost_inr * ref.portion_scale * 100) / 100;
      if (scaledCost <= slotBudget * 1.15) {
        score += 15;
        reasons.push(`Within ₹${slotBudget.toFixed(0)} slot budget`);
      } else {
        score -= Math.min(25, (scaledCost - slotBudget) * 1.5);
      }

      const scaledProtein = recipe.total_protein_g * ref.portion_scale;
      score += Math.min(18, scaledProtein * 2.2);

      if ((recipe.total_iron_mg ?? 0) > 1.2) {
        score += 8;
        reasons.push('Source of dietary iron');
      }
      if ((recipe.total_calcium_mg ?? 0) > 60) {
        score += 6;
      }

      return {
        recipe,
        ingRows,
        score,
        reasons,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    // Safe fallback minimal cooked cereal-dal recommendation from food_items
    const safeFoods = db.prepare('SELECT * FROM food_items WHERE age_min_months <= ?').all(input.age_months) as FoodItemRow[];
    const usable = safeFoods.filter((f) => {
      const al = parseJsonArray(f.allergen_tags);
      return !allergiesLower.some((a) => al.includes(a));
    });
    const cereal = usable.find((f) => f.category === 'Cereals & Millets') || usable[0];
    const pulse = usable.find((f) => f.category === 'Pulses & Legumes') || usable[1] || cereal;
    const cal = Math.round(((cereal?.calories_kcal ?? 150) * 0.3 + (pulse?.calories_kcal ?? 100) * 0.2) * 10) / 10;
    const prot = Math.round(((cereal?.protein_g ?? 3) * 0.3 + (pulse?.protein_g ?? 4) * 0.2) * 10) / 10;
    return {
      meal_slot: slot,
      meal_name: `${cereal?.name ?? 'Soft Cereal'} & ${pulse?.name ?? 'Dal'} Mash`,
      recipe_id: null,
      ingredients: [
        ...(cereal ? [{ food_item_id: cereal.id, name: cereal.name, quantity_g: 30, unit_label: '30 g' }] : []),
        ...(pulse && pulse.id !== cereal?.id
          ? [{ food_item_id: pulse.id, name: pulse.name, quantity_g: 20, unit_label: '20 g' }]
          : []),
      ],
      portion_info: `Age-scaled soft portion (~80 g cooked). ${ref.texture_guidance}`,
      calories_kcal: cal,
      protein_g: prot,
      carbs_g: Math.round(cal * 0.16),
      fat_g: 1.5,
      micronutrients: {
        calcium_mg: cereal?.calcium_mg != null ? Math.round(cereal.calcium_mg * 0.3) : null,
        iron_mg: pulse?.iron_mg != null ? Math.round(pulse.iron_mg * 0.2 * 10) / 10 : null,
        fibre_g: null,
      },
      missing_nutrients_note: 'Partial micronutrient data: fallback simple combination generated after strict allergen exclusions.',
      estimated_cost_inr: 6.5,
      instructions: `Wash and pressure-cook ${cereal?.name ?? 'grain'} and ${pulse?.name ?? 'dal'} together until very soft. Mash well to match age-appropriate texture.`,
      score_explanation: 'Generated safely under strict allergen and age-safety exclusions.',
    };
  }

  const chosen = scored[0];
  const { recipe, ingRows, reasons } = chosen;
  const scale = ref.portion_scale;
  const instructionsArr = parseJsonArray(recipe.instructions).length
    ? (JSON.parse(recipe.instructions) as string[])
    : [recipe.instructions];

  const missingList: string[] = [];
  if (recipe.total_calcium_mg === null) missingList.push('Calcium');
  if (recipe.total_iron_mg === null) missingList.push('Iron');
  if (recipe.total_fibre_g === null) missingList.push('Fibre');

  return {
    meal_slot: slot,
    meal_name: recipe.title,
    recipe_id: recipe.id,
    ingredients: ingRows.map((i) => ({
      food_item_id: i.food_item_id,
      name: i.name,
      quantity_g: Math.round(i.quantity_g * scale),
      unit_label: `${Math.round(i.quantity_g * scale)} g`,
    })),
    portion_info: `${Math.round(recipe.serving_size_g * scale)} g cooked portion (${ref.age_bracket.split('(')[0].trim()})`,
    calories_kcal: Math.round(recipe.total_calories_kcal * scale * 10) / 10,
    protein_g: Math.round(recipe.total_protein_g * scale * 10) / 10,
    carbs_g: Math.round(recipe.total_carbs_g * scale * 10) / 10,
    fat_g: Math.round(recipe.total_fat_g * scale * 10) / 10,
    micronutrients: {
      calcium_mg: recipe.total_calcium_mg !== null ? Math.round(recipe.total_calcium_mg * scale * 10) / 10 : null,
      iron_mg: recipe.total_iron_mg !== null ? Math.round(recipe.total_iron_mg * scale * 10) / 10 : null,
      fibre_g: recipe.total_fibre_g !== null ? Math.round(recipe.total_fibre_g * scale * 10) / 10 : null,
    },
    missing_nutrients_note:
      missingList.length > 0
        ? `Partial data: ${missingList.join(', ')} unavailable for one or more ingredients.`
        : 'All core macro and tracked micronutrients available from linked food records.',
    estimated_cost_inr: Math.round(recipe.estimated_cost_inr * scale * 100) / 100,
    instructions: instructionsArr.join(' '),
    score_explanation: reasons.length > 0 ? reasons.join(' · ') : 'Selected by balanced rule scoring.',
  };
}

export function generateDailyMealPlan(input: MealPlanRequestInput) {
  const slots: GeneratedMealSlot['meal_slot'][] = [
    'breakfast',
    'morning_snack',
    'lunch',
    'evening_snack',
    'dinner',
  ];
  const usedIds: number[] = [];
  const items: GeneratedMealSlot[] = [];

  for (const slot of slots) {
    const item = generateSlotRecommendation(input, slot, usedIds);
    if (item.recipe_id) usedIds.push(item.recipe_id);
    items.push(item);
  }

  const ref = getAgeNutritionReference(input.age_months);

  const totals = items.reduce(
    (acc, item) => {
      acc.calories += item.calories_kcal;
      acc.protein += item.protein_g;
      acc.carbs += item.carbs_g;
      acc.fat += item.fat_g;
      acc.cost += item.estimated_cost_inr;
      if (item.micronutrients.calcium_mg !== null) {
        acc.calcium = (acc.calcium ?? 0) + item.micronutrients.calcium_mg;
      }
      if (item.micronutrients.iron_mg !== null) {
        acc.iron = (acc.iron ?? 0) + item.micronutrients.iron_mg;
      }
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, cost: 0, calcium: null as number | null, iron: null as number | null }
  );

  return {
    reference: ref,
    items,
    totals: {
      calories_kcal: Math.round(totals.calories * 10) / 10,
      protein_g: Math.round(totals.protein * 10) / 10,
      carbs_g: Math.round(totals.carbs * 10) / 10,
      fat_g: Math.round(totals.fat * 10) / 10,
      calcium_mg: totals.calcium !== null ? Math.round(totals.calcium * 10) / 10 : null,
      iron_mg: totals.iron !== null ? Math.round(totals.iron * 10) / 10 : null,
      estimated_cost_inr: Math.round(totals.cost * 100) / 100,
    },
    engine_notes:
      'Generated using a transparent rule-based Indian meal recommendation engine ranking local recipes by age safety, allergen exclusion, dietary preference, regional availability, nutrient density, and daily budget. Not a medical therapeutic diet.',
  };
}
