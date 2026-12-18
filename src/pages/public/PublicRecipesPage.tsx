import { useEffect, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import { apiFetch } from '../../services/api';
import type { Recipe } from '../../types';
import { EmptyState, LoadingRows, Modal, SafeImage } from '../../components/UiPrimitives';

const CATEGORIES = ['All', 'Breakfast', 'Main Meal', 'Snack & Fruit', 'Porridge & Complementary'];

export function PublicRecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [region, setRegion] = useState('All');
  const [selected, setSelected] = useState<Recipe | null>(null);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (category !== 'All') qs.set('category', category);
    if (region !== 'All') qs.set('region', region);
    if (search.trim()) qs.set('search', search.trim());

    apiFetch<{ recipes: Recipe[] }>(`/api/public/recipes?${qs.toString()}`)
      .then((res) => setRecipes(res.recipes))
      .catch(() => setRecipes([]))
      .finally(() => setLoading(false));
  }, [category, region, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2 border-b border-[#E2E8F0] pb-6">
        <p className="text-xs font-medium text-[#0284C7]">Ingredient-Calculated Indian Recipes</p>
        <h1 className="text-3xl font-bold text-[#0F172A]">Healthy Indian Recipes for Anganwadi Children</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">
          Every recipe’s calories, protein, carbohydrates, fat, micronutrients, and estimated cost are calculated
          directly from the local Indian food composition database.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F9FF] border border-[#E0F2FE] rounded-lg">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                category === cat ? 'bg-white text-[#0284C7] shadow-sm' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes..."
              aria-label="Search recipes"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label="Filter by region"
            className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
          >
            <option value="All">All Regions</option>
            <option value="Pan-Indian">Pan-Indian</option>
            <option value="South India">South India</option>
            <option value="North India">North India</option>
            <option value="West India">West India</option>
            <option value="East India">East India</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={4} />
      ) : recipes.length === 0 ? (
        <EmptyState
          title="No matching recipes found"
          description="Try clearing your search filter or choosing another Indian meal category."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
                setRegion('All');
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0284C7] rounded-lg"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recipes.map((r) => (
            <article
              key={r.id}
              className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="h-44 bg-[#F0F9FF] border-b border-[#E2E8F0] overflow-hidden">
                  <SafeImage
                    src={r.image_path}
                    alt={r.title}
                    className="w-full h-full object-cover"
                    fallbackTitle={`${r.category} · ${r.region}`}
                  />
                </div>
                <div className="p-5 space-y-3">
                  <p className="text-xs text-[#64748B]">
                    {r.category} · {r.region} · {r.age_group_label}
                  </p>
                  <h3 className="text-lg font-semibold text-[#0F172A] leading-snug">{r.title}</h3>
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#E2E8F0] text-center">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A] tabular-nums">{r.total_calories_kcal}</p>
                      <p className="text-[11px] text-[#64748B]">kcal</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0F172A] tabular-nums">{r.total_protein_g}g</p>
                      <p className="text-[11px] text-[#64748B]">Protein</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0F172A] tabular-nums">{r.serving_size_g}g</p>
                      <p className="text-[11px] text-[#64748B]">Serving</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0284C7] tabular-nums">₹{r.estimated_cost_inr.toFixed(1)}</p>
                      <p className="text-[11px] text-[#64748B]">Est. Cost</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F0F9FF]/50 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums">
                  <Clock className="w-3.5 h-3.5" /> {r.prep_time_mins} mins
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(r)}
                  className="text-sm font-semibold text-[#0284C7] hover:text-[#0369A1]"
                >
                  View Recipe
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title || 'Recipe Details'} maxWidth="max-w-2xl">
        {selected && (
          <div className="space-y-5 text-sm">
            <p className="text-xs text-[#64748B]">
              {selected.category} · {selected.region} · Age suitability: {selected.age_group_label} · Serving: {selected.serving_size_g} g
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-[#F0F9FF] border border-[#E0F2FE] rounded-xl p-4 text-center">
              <div>
                <p className="font-bold text-[#0F172A] tabular-nums">{selected.total_calories_kcal} kcal</p>
                <p className="text-xs text-[#64748B]">Energy</p>
              </div>
              <div>
                <p className="font-bold text-[#0F172A] tabular-nums">{selected.total_protein_g} g</p>
                <p className="text-xs text-[#64748B]">Protein</p>
              </div>
              <div>
                <p className="font-bold text-[#0F172A] tabular-nums">{selected.total_carbs_g} g</p>
                <p className="text-xs text-[#64748B]">Carbs</p>
              </div>
              <div>
                <p className="font-bold text-[#0F172A] tabular-nums">{selected.total_fat_g} g</p>
                <p className="text-xs text-[#64748B]">Fat</p>
              </div>
              <div>
                <p className="font-bold text-[#0284C7] tabular-nums">₹{selected.estimated_cost_inr.toFixed(2)}</p>
                <p className="text-xs text-[#64748B]">Est. Cost</p>
              </div>
            </div>

            <div className="text-xs text-[#64748B] flex flex-wrap gap-4 tabular-nums">
              <span>Calcium: {selected.total_calcium_mg !== null ? `${selected.total_calcium_mg} mg` : 'Partial data'}</span>
              <span>Iron: {selected.total_iron_mg !== null ? `${selected.total_iron_mg} mg` : 'Partial data'}</span>
              <span>Fibre: {selected.total_fibre_g !== null ? `${selected.total_fibre_g} g` : 'Partial data'}</span>
              <span>Allergens: {selected.allergen_tags.length ? selected.allergen_tags.join(', ') : 'None flagged'}</span>
            </div>

            <div>
              <h4 className="font-semibold text-[#0F172A] mb-2">Ingredients</h4>
              <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
                {selected.ingredients.map((ing, i) => (
                  <li key={i} className="px-4 py-2.5 flex items-center justify-between">
                    <span className="text-[#0F172A]">{ing.name}</span>
                    <span className="text-[#64748B] tabular-nums">
                      {ing.quantity_g} g ({ing.unit_label})
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-[#0F172A] mb-2">Preparation Instructions</h4>
              <ol className="list-decimal list-inside space-y-2 text-[#64748B]">
                {selected.instructions.map((step, i) => (
                  <li key={i} className="leading-relaxed text-[#0F172A]">
                    <span className="text-[#64748B]">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
