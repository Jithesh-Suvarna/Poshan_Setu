import { useEffect, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { FoodItem, Recipe } from '../../types';
import { ConfirmDialog, LoadingRows, Modal, SafeImage } from '../../components/UiPrimitives';

export function RecipesPage() {
  const { user, notify } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'worker';

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null);

  const [title, setTitle] = useState('');
  const [recCategory, setRecCategory] = useState('Main Meal');
  const [region, setRegion] = useState('Pan-Indian');
  const [ageLabel, setAgeLabel] = useState('1–6 years');
  const [ageMin, setAgeMin] = useState('9');
  const [prepMins, setPrepMins] = useState('20');
  const [instructions, setInstructions] = useState('');
  const [ingredients, setIngredients] = useState<Array<{ food_item_id: number; quantity_g: number }>>([]);

  const loadRecipes = () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (category !== 'All') qs.set('category', category);

    Promise.all([
      apiFetch<{ recipes: Recipe[] }>(`/api/recipes?${qs.toString()}`),
      apiFetch<{ foods: FoodItem[] }>('/api/foods'),
    ])
      .then(([rRes, fRes]) => {
        setRecipes(rRes.recipes);
        setFoods(fRes.foods);
        if (ingredients.length === 0 && fRes.foods[0]) {
          setIngredients([{ food_item_id: fRes.foods[0].id, quantity_g: 30 }]);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRecipes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category]);

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/recipes', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category: recCategory,
          region,
          age_group_label: ageLabel,
          age_min_months: Number(ageMin),
          prep_time_mins: Number(prepMins),
          instructions,
          ingredients: ingredients.map((i) => ({
            food_item_id: i.food_item_id,
            quantity_g: i.quantity_g,
            unit_label: `${i.quantity_g} g`,
          })),
        }),
      });
      notify('Recipe created and nutrients calculated from ingredients.', 'success');
      setCreateModal(false);
      setTitle('');
      setInstructions('');
      loadRecipes();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create recipe.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/recipes/${deleteTarget.id}`, { method: 'DELETE' });
      notify('Recipe removed.', 'info');
      setDeleteTarget(null);
      loadRecipes();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {user?.role === 'parent' ? 'Healthy Indian Food Guide' : 'Indian Recipe Management'}
          </h1>
          <p className="text-sm text-[#64748B]">
            Nutrients and estimated INR costs are computed automatically from linked ingredient quantities.
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => setCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
          >
            <Plus className="w-4 h-4" /> Add Custom Recipe
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipes..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
        >
          <option value="All">All Categories</option>
          <option value="Breakfast">Breakfast</option>
          <option value="Main Meal">Main Meal</option>
          <option value="Snack & Fruit">Snack & Fruit</option>
          <option value="Porridge & Complementary">Porridge & Complementary</option>
        </select>
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recipes.map((r) => (
            <div key={r.id} className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col justify-between">
              <div>
                <div className="h-40 bg-[#F0F9FF] border-b border-[#E2E8F0]">
                  <SafeImage
                    src={r.image_path}
                    alt={r.title}
                    className="w-full h-full object-cover"
                    fallbackTitle={`${r.category} · ${r.region}`}
                  />
                </div>
                <div className="p-4 space-y-2">
                  <p className="text-xs text-[#64748B]">
                    {r.category} · {r.region} · {r.age_group_label}
                  </p>
                  <h2 className="text-base font-bold text-[#0F172A]">{r.title}</h2>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {r.total_calories_kcal} kcal · {r.total_protein_g}g protein · {r.serving_size_g}g · ₹
                    {r.estimated_cost_inr.toFixed(2)}
                  </p>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between bg-[#F0F9FF]/40">
                <button
                  type="button"
                  onClick={() => setSelected(r)}
                  className="text-xs font-semibold text-[#0284C7] hover:underline"
                >
                  Ingredients & Instructions
                </button>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    aria-label={`Delete ${r.title}`}
                    className="p-1 text-[#64748B] hover:text-[#DC2626]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title || 'Recipe'} maxWidth="max-w-2xl">
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-4 gap-2 bg-[#F0F9FF] rounded-lg p-3 text-center tabular-nums">
              <div><strong>{selected.total_calories_kcal}</strong><p className="text-xs text-[#64748B]">kcal</p></div>
              <div><strong>{selected.total_protein_g} g</strong><p className="text-xs text-[#64748B]">Protein</p></div>
              <div><strong>{selected.total_iron_mg ?? '—'} mg</strong><p className="text-xs text-[#64748B]">Iron</p></div>
              <div><strong>₹{selected.estimated_cost_inr.toFixed(2)}</strong><p className="text-xs text-[#64748B]">Est. Cost</p></div>
            </div>
            <div>
              <h4 className="font-semibold mb-1.5">Ingredients</h4>
              <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
                {selected.ingredients.map((i, idx) => (
                  <li key={idx} className="px-3 py-2 flex justify-between">
                    <span>{i.name}</span>
                    <span className="tabular-nums text-[#64748B]">{i.quantity_g} g</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-1.5">Instructions</h4>
              <ol className="list-decimal list-inside space-y-1 text-[#64748B]">
                {selected.instructions.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Recipe Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Indian Recipe" maxWidth="max-w-2xl">
        <form onSubmit={handleCreateRecipe} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Recipe Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Drumstick Leaves Moong Dal Soup"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={recCategory}
                onChange={(e) => setRecCategory(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Main Meal">Main Meal</option>
                <option value="Snack & Fruit">Snack & Fruit</option>
                <option value="Porridge & Complementary">Porridge & Complementary</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              >
                <option value="Pan-Indian">Pan-Indian</option>
                <option value="South India">South India</option>
                <option value="North India">North India</option>
                <option value="West India">West India</option>
                <option value="East India">East India</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Min Age (m)</label>
                <input
                  type="number"
                  min={6}
                  max={72}
                  value={ageMin}
                  onChange={(e) => setAgeMin(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Prep (mins)</label>
                <input
                  type="number"
                  value={prepMins}
                  onChange={(e) => setPrepMins(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium">Ingredients (grams)</label>
              <button
                type="button"
                onClick={() =>
                  foods[0] && setIngredients([...ingredients, { food_item_id: foods[0].id, quantity_g: 25 }])
                }
                className="text-xs font-semibold text-[#0284C7] hover:underline"
              >
                + Add Ingredient
              </button>
            </div>
            {ingredients.map((ing, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={ing.food_item_id}
                  onChange={(e) => {
                    const next = [...ingredients];
                    next[idx].food_item_id = Number(e.target.value);
                    setIngredients(next);
                  }}
                  className="flex-1 px-3 py-2 border border-[#E2E8F0] rounded-lg"
                >
                  {foods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={ing.quantity_g}
                  onChange={(e) => {
                    const next = [...ingredients];
                    next[idx].quantity_g = Number(e.target.value);
                    setIngredients(next);
                  }}
                  className="w-24 px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
                />
                <span className="text-xs text-[#64748B]">g</span>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Cooking Instructions (one step per line)</label>
            <textarea
              required
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Wash ingredients thoroughly.&#10;Cook until soft and mash."
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCreateModal(false)} className="px-4 py-2 border border-[#E2E8F0] rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 font-semibold text-white bg-[#0284C7] rounded-lg">
              Create & Calculate Nutrients
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Recipe"
        message={`Remove "${deleteTarget?.title}" from recipes?`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
