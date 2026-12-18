import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Download, RefreshCw, Save, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { ChildProfile, FoodItem, MealPlanSlotItem, SavedMealPlan } from '../../types';
import { Modal, ScreeningBanner } from '../../components/UiPrimitives';
import { exportMealPlanToPdf } from '../../utils/exportUtils';

interface GeneratedPlanResponse {
  reference: {
    age_bracket: string;
    energy_kcal: number;
    protein_g: number;
    calcium_mg: number;
    iron_mg: number;
    texture_guidance: string;
    safety_rules: string[];
  };
  items: MealPlanSlotItem[];
  totals: {
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    calcium_mg: number | null;
    iron_mg: number | null;
    estimated_cost_inr: number;
  };
  engine_notes: string;
}

export function MealPlannerPage() {
  const { user, notify } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'worker';
  const [searchParams] = useSearchParams();

  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [savedPlans, setSavedPlans] = useState<SavedMealPlan[]>([]);

  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [ageMonths, setAgeMonths] = useState<number>(24);
  const [dietPref, setDietPref] = useState<'vegetarian' | 'eggetarian' | 'non_vegetarian'>('vegetarian');
  const [regionPref, setRegionPref] = useState<string>('Pan-Indian');
  const [allergiesText, setAllergiesText] = useState<string>('');
  const [ingredientsText, setIngredientsText] = useState<string>('ragi, rice, moong dal, banana, spinach');
  const [budgetInr, setBudgetInr] = useState<number>(35);
  const [planTitle, setPlanTitle] = useState<string>('Balanced Indian Child Meal Plan');

  const [generated, setGenerated] = useState<GeneratedPlanResponse | null>(null);
  const [generating, setGenerating] = useState(false);

  // Replace ingredient modal state
  const [replaceModal, setReplaceModal] = useState<{
    slotIndex: number;
    oldFoodId: number;
    oldFoodName: string;
  } | null>(null);
  const [newFoodId, setNewFoodId] = useState<string>('');

  // Compare two saved plans
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const loadAll = async () => {
    try {
      const [childRes, foodRes, plansRes] = await Promise.all([
        apiFetch<{ children: ChildProfile[] }>('/api/children'),
        apiFetch<{ foods: FoodItem[] }>('/api/foods'),
        apiFetch<{ meal_plans: SavedMealPlan[] }>('/api/meal-plans'),
      ]);
      setChildren(childRes.children);
      setFoods(foodRes.foods);
      setSavedPlans(plansRes.meal_plans);

      const paramChild = searchParams.get('child_id');
      if (paramChild && childRes.children.some((c) => String(c.id) === paramChild)) {
        applyChildDefaults(childRes.children.find((c) => String(c.id) === paramChild)!);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load meal planner data.', 'error');
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyChildDefaults = (ch: ChildProfile) => {
    setSelectedChildId(String(ch.id));
    setAgeMonths(Math.min(72, Math.max(6, Math.round(ch.age_months))));
    setDietPref(ch.dietary_preference);
    setAllergiesText(ch.allergies.join(', '));
    setPlanTitle(`${ch.full_name} Daily Meal Plan`);
  };

  const handleChildChange = (cid: string) => {
    setSelectedChildId(cid);
    const ch = children.find((c) => String(c.id) === cid);
    if (ch) applyChildDefaults(ch);
  };

  const parseCommaList = (txt: string) =>
    txt
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const recomputeTotals = (items: MealPlanSlotItem[]) => {
    let calories_kcal = 0;
    let protein_g = 0;
    let carbs_g = 0;
    let fat_g = 0;
    let estimated_cost_inr = 0;
    let calSum: number | null = 0;
    let ironSum: number | null = 0;

    for (const it of items) {
      calories_kcal += it.calories_kcal;
      protein_g += it.protein_g;
      carbs_g += it.carbs_g;
      fat_g += it.fat_g;
      estimated_cost_inr += it.estimated_cost_inr;
      if (it.micronutrients.calcium_mg !== null && calSum !== null) calSum += it.micronutrients.calcium_mg;
      if (it.micronutrients.iron_mg !== null && ironSum !== null) ironSum += it.micronutrients.iron_mg;
    }

    return {
      calories_kcal: Math.round(calories_kcal * 10) / 10,
      protein_g: Math.round(protein_g * 10) / 10,
      carbs_g: Math.round(carbs_g * 10) / 10,
      fat_g: Math.round(fat_g * 10) / 10,
      calcium_mg: calSum !== null ? Math.round(calSum * 10) / 10 : null,
      iron_mg: ironSum !== null ? Math.round(ironSum * 10) / 10 : null,
      estimated_cost_inr: Math.round(estimated_cost_inr * 100) / 100,
    };
  };

  const generatePlan = async () => {
    setGenerating(true);
    try {
      const res = await apiFetch<GeneratedPlanResponse>('/api/meal-plans/generate', {
        method: 'POST',
        body: JSON.stringify({
          child_id: selectedChildId ? Number(selectedChildId) : null,
          age_months: ageMonths,
          dietary_preference: dietPref,
          regional_preference: regionPref,
          allergies: parseCommaList(allergiesText),
          available_ingredients: parseCommaList(ingredientsText),
          daily_budget_inr: budgetInr,
        }),
      });
      setGenerated(res);
      notify('Rule-based Indian meal plan generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Generation failed.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const regenerateSlot = async (slotIndex: number) => {
    if (!generated) return;
    const currentItem = generated.items[slotIndex];
    try {
      const res = await apiFetch<{ item: MealPlanSlotItem }>('/api/meal-plans/regenerate-slot', {
        method: 'POST',
        body: JSON.stringify({
          meal_slot: currentItem.meal_slot,
          age_months: ageMonths,
          dietary_preference: dietPref,
          regional_preference: regionPref,
          allergies: parseCommaList(allergiesText),
          available_ingredients: parseCommaList(ingredientsText),
          daily_budget_inr: budgetInr,
          exclude_recipe_ids: currentItem.recipe_id ? [currentItem.recipe_id] : [],
        }),
      });
      const updatedItems = [...generated.items];
      updatedItems[slotIndex] = res.item;
      setGenerated({
        ...generated,
        items: updatedItems,
        totals: recomputeTotals(updatedItems),
      });
      notify(`Updated ${currentItem.meal_slot.replace('_', ' ')} suggestion.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not regenerate slot.', 'error');
    }
  };

  const confirmReplaceIngredient = async () => {
    if (!generated || !replaceModal || !newFoodId) return;
    const currentItem = generated.items[replaceModal.slotIndex];
    try {
      const res = await apiFetch<{ item: MealPlanSlotItem }>('/api/meal-plans/replace-ingredient', {
        method: 'POST',
        body: JSON.stringify({
          slot_item: currentItem,
          replace_food_item_id: replaceModal.oldFoodId,
          new_food_item_id: Number(newFoodId),
        }),
      });
      const updatedItems = [...generated.items];
      updatedItems[replaceModal.slotIndex] = res.item;
      setGenerated({
        ...generated,
        items: updatedItems,
        totals: recomputeTotals(updatedItems),
      });
      setReplaceModal(null);
      notify('Ingredient replaced and nutrients recalculated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Replacement failed.', 'error');
    }
  };

  const savePlan = async () => {
    if (!generated) return;
    try {
      await apiFetch('/api/meal-plans', {
        method: 'POST',
        body: JSON.stringify({
          child_id: selectedChildId ? Number(selectedChildId) : null,
          plan_title: planTitle,
          target_age_months: ageMonths,
          dietary_preference: dietPref,
          regional_preference: regionPref,
          allergies_excluded: parseCommaList(allergiesText),
          daily_budget_inr: budgetInr,
          totals: generated.totals,
          items: generated.items,
          nutrition_target_note: generated.reference.age_bracket,
          engine_notes: generated.engine_notes,
        }),
      });
      notify('Meal plan saved to local SQLite database.', 'success');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const deleteSavedPlan = async (id: number) => {
    try {
      await apiFetch(`/api/meal-plans/${id}`, { method: 'DELETE' });
      notify('Saved meal plan deleted.', 'info');
      setCompareIds((prev) => prev.filter((x) => x !== id));
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  const comparedPlans = savedPlans.filter((p) => compareIds.includes(p.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {user?.role === 'parent' ? 'Child Meal Plans' : 'AI-Assisted Indian Meal Planner'}
          </h1>
          <p className="text-sm text-[#64748B]">
            Transparent rule-based recommendation engine ranking local Indian foods by age safety, allergen rules,
            regional fit, and INR budget.
          </p>
        </div>
      </div>

      {/* Generator Controls */}
      {isStaff && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Child Profile (Optional)</label>
              <select
                value={selectedChildId}
                onChange={(e) => handleChildChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">General Age-Group Plan</option>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.child_code} · {c.full_name} ({c.age_months}m)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Age (6–72 months)</label>
              <input
                type="number"
                min={6}
                max={72}
                value={ageMonths}
                onChange={(e) => setAgeMonths(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Dietary Preference</label>
              <select
                value={dietPref}
                onChange={(e) => setDietPref(e.target.value as typeof dietPref)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Regional Preference</label>
              <select
                value={regionPref}
                onChange={(e) => setRegionPref(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="Pan-Indian">Pan-Indian</option>
                <option value="South India">South India</option>
                <option value="North India">North India</option>
                <option value="West India">West India</option>
                <option value="East India">East India</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Exclude Allergens (comma separated)</label>
              <input
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="e.g. peanut, milk, egg"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Available Kitchen Ingredients</label>
              <input
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                placeholder="ragi, moong dal, spinach, banana"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Daily Budget Target (INR)</label>
              <input
                type="number"
                min={10}
                max={500}
                value={budgetInr}
                onChange={(e) => setBudgetInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <input
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              aria-label="Meal plan title"
              className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
            <button
              type="button"
              onClick={generatePlan}
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>{generating ? 'Generating...' : 'Generate Daily Meal Plan'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Active Generated Plan */}
      {generated && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">{planTitle}</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {generated.reference.age_bracket} · {generated.reference.texture_guidance}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={savePlan}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
              >
                <Save className="w-4 h-4" /> Save Plan
              </button>
              <button
                type="button"
                onClick={() =>
                  exportMealPlanToPdf({
                    title: planTitle,
                    childName: children.find((c) => String(c.id) === selectedChildId)?.full_name,
                    ageMonths,
                    dietaryPreference: dietPref,
                    regionalPreference: regionPref,
                    dailyBudgetInr: budgetInr,
                    totals: generated.totals,
                    items: generated.items,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
              >
                <Download className="w-4 h-4" /> Export PDF
              </button>
            </div>
          </div>

          {/* Totals vs Reference Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-[#F0F9FF] border border-[#E0F2FE] rounded-xl p-4 text-center tabular-nums">
            <div>
              <p className="text-base font-bold text-[#0F172A]">{generated.totals.calories_kcal}</p>
              <p className="text-[11px] text-[#64748B]">kcal (Ref: {generated.reference.energy_kcal})</p>
            </div>
            <div>
              <p className="text-base font-bold text-[#0F172A]">{generated.totals.protein_g}g</p>
              <p className="text-[11px] text-[#64748B]">Protein (Ref: {generated.reference.protein_g}g)</p>
            </div>
            <div>
              <p className="text-base font-bold text-[#0F172A]">{generated.totals.carbs_g}g</p>
              <p className="text-[11px] text-[#64748B]">Carbs</p>
            </div>
            <div>
              <p className="text-base font-bold text-[#0F172A]">{generated.totals.fat_g}g</p>
              <p className="text-[11px] text-[#64748B]">Fat</p>
            </div>
            <div>
              <p className="text-base font-bold text-[#0F172A]">
                {generated.totals.iron_mg !== null ? `${generated.totals.iron_mg}mg` : 'Partial'}
              </p>
              <p className="text-[11px] text-[#64748B]">Iron (Ref: {generated.reference.iron_mg}mg)</p>
            </div>
            <div>
              <p className="text-base font-bold text-[#0284C7]">₹{generated.totals.estimated_cost_inr.toFixed(2)}</p>
              <p className="text-[11px] text-[#64748B]">Cost (Target: ₹{budgetInr})</p>
            </div>
          </div>

          {/* 5 Meal Slots */}
          <div className="space-y-4">
            {generated.items.map((slot, idx) => (
              <div key={slot.meal_slot} className="border border-[#E2E8F0] rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0284C7] uppercase tracking-wider">
                      {slot.meal_slot.replace('_', ' ')}
                    </p>
                    <h3 className="text-base font-bold text-[#0F172A]">{slot.meal_name}</h3>
                    <p className="text-xs text-[#64748B]">{slot.portion_info}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-[#0F172A] tabular-nums">
                      {slot.calories_kcal} kcal · {slot.protein_g}g protein · ₹{slot.estimated_cost_inr.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => regenerateSlot(idx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0284C7] bg-[#F0F9FF] border border-[#E0F2FE] rounded-lg hover:bg-[#E0F2FE]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                    </button>
                  </div>
                </div>

                {/* Ingredients with Replace Option */}
                <div className="flex flex-wrap gap-2">
                  {slot.ingredients.map((ing) => (
                    <button
                      key={ing.food_item_id}
                      type="button"
                      onClick={() => {
                        setReplaceModal({
                          slotIndex: idx,
                          oldFoodId: ing.food_item_id,
                          oldFoodName: ing.name,
                        });
                        setNewFoodId(String(foods[0]?.id || ''));
                      }}
                      title="Click to replace this ingredient"
                      className="text-xs px-2.5 py-1 bg-[#F0F9FF] border border-[#E0F2FE] rounded-md text-[#0F172A] hover:border-[#0284C7] transition-colors"
                    >
                      {ing.name} ({ing.unit_label}) · Replace
                    </button>
                  ))}
                </div>

                <p className="text-xs text-[#64748B] leading-relaxed">{slot.instructions}</p>
                <p className="text-[11px] text-[#64748B]">
                  {slot.score_explanation} · {slot.missing_nutrients_note}
                </p>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#64748B]">{generated.engine_notes}</p>
        </div>
      )}

      {/* Saved Meal Plans & Compare */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Saved Meal Plans</h2>
            <p className="text-xs text-[#64748B]">Select any two saved plans to compare nutrition and cost side by side.</p>
          </div>
          {compareIds.length === 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Compare Selected (2)
            </button>
          )}
        </div>

        {savedPlans.length === 0 ? (
          <p className="text-sm text-[#64748B]">No saved meal plans yet. Generate a plan above and click Save Plan.</p>
        ) : (
          <div className="space-y-4">
            {savedPlans.map((plan) => (
              <div key={plan.id} className="border border-[#E2E8F0] rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={compareIds.includes(plan.id)}
                      onChange={() => toggleCompare(plan.id)}
                      aria-label={`Select ${plan.plan_title} for comparison`}
                      className="mt-1 rounded border-[#E2E8F0]"
                    />
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">{plan.plan_title}</h3>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        {plan.child_name ? `${plan.child_name} · ` : ''}
                        Age {plan.target_age_months}m · {plan.dietary_preference} · {plan.regional_preference} ·{' '}
                        {plan.total_calories_kcal} kcal · {plan.total_protein_g}g protein · ₹
                        {plan.total_estimated_cost_inr.toFixed(2)}/day
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        exportMealPlanToPdf({
                          title: plan.plan_title,
                          childName: plan.child_name || undefined,
                          ageMonths: plan.target_age_months,
                          dietaryPreference: plan.dietary_preference,
                          regionalPreference: plan.regional_preference,
                          dailyBudgetInr: plan.daily_budget_inr,
                          totals: {
                            calories_kcal: plan.total_calories_kcal,
                            protein_g: plan.total_protein_g,
                            carbs_g: plan.total_carbs_g,
                            fat_g: plan.total_fat_g,
                            estimated_cost_inr: plan.total_estimated_cost_inr,
                          },
                          items: plan.items,
                        })
                      }
                      className="px-3 py-1.5 text-xs font-medium text-[#0284C7] border border-[#E0F2FE] bg-[#F0F9FF] rounded-lg"
                    >
                      PDF
                    </button>
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => deleteSavedPlan(plan.id)}
                        aria-label="Delete saved meal plan"
                        className="p-1.5 text-[#64748B] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                  {plan.items.map((it, idx) => (
                    <div key={idx} className="bg-[#F0F9FF] rounded-lg p-2.5">
                      <p className="font-semibold text-[#0284C7] capitalize">{it.meal_slot.replace('_', ' ')}</p>
                      <p className="text-[#0F172A] font-medium mt-0.5">{it.meal_name}</p>
                      <p className="text-[#64748B] tabular-nums mt-0.5">
                        {it.calories_kcal} kcal · ₹{it.estimated_cost_inr.toFixed(1)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ScreeningBanner />

      {/* Replace Ingredient Modal */}
      <Modal
        open={Boolean(replaceModal)}
        onClose={() => setReplaceModal(null)}
        title={`Replace "${replaceModal?.oldFoodName}"`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#64748B]">
            Choose a replacement ingredient from the local food database. Macros, micronutrients, and estimated cost will
            recalculate automatically.
          </p>
          <select
            value={newFoodId}
            onChange={(e) => setNewFoodId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          >
            {foods.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.calories_kcal} kcal / {f.reference_qty_g}g · ₹{f.estimated_cost_inr})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setReplaceModal(null)}
              className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmReplaceIngredient}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] rounded-lg"
            >
              Apply Replacement
            </button>
          </div>
        </div>
      </Modal>

      {/* Compare Two Meal Plans Modal */}
      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} title="Compare Saved Meal Plans" maxWidth="max-w-3xl">
        {comparedPlans.length === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            {comparedPlans.map((p) => (
              <div key={p.id} className="border border-[#E2E8F0] rounded-xl p-4 space-y-3">
                <h4 className="font-bold text-[#0F172A]">{p.plan_title}</h4>
                <div className="grid grid-cols-2 gap-2 bg-[#F0F9FF] rounded-lg p-3 text-xs tabular-nums">
                  <span>Energy: <strong>{p.total_calories_kcal} kcal</strong></span>
                  <span>Protein: <strong>{p.total_protein_g} g</strong></span>
                  <span>Carbs: <strong>{p.total_carbs_g} g</strong></span>
                  <span>Fat: <strong>{p.total_fat_g} g</strong></span>
                  <span>Cost: <strong>₹{p.total_estimated_cost_inr.toFixed(2)}</strong></span>
                  <span>Region: <strong>{p.regional_preference}</strong></span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {p.items.map((it, i) => (
                    <li key={i} className="flex justify-between border-b border-[#E2E8F0] pb-1">
                      <span className="capitalize text-[#64748B]">{it.meal_slot.replace('_', ' ')}</span>
                      <span className="font-medium text-[#0F172A]">{it.meal_name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
