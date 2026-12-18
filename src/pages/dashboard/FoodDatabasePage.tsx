import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Edit2, Plus, Search, Trash2, Upload } from 'lucide-react';
import { apiDownload, apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { FoodItem } from '../../types';
import { ConfirmDialog, LoadingRows, Modal } from '../../components/UiPrimitives';

interface ImportPreview {
  file_name: string;
  total_rows: number;
  valid_count: number;
  error_count: number;
  valid_rows: Array<Record<string, unknown>>;
  errors: Array<{ row_number: number; message: string }>;
}

const CATEGORIES = [
  'All',
  'Cereals & Millets',
  'Pulses & Legumes',
  'Leafy & Other Vegetables',
  'Seasonal Fruits',
  'Dairy & Protein',
  'Nuts, Seeds & Fats',
  'Sweeteners & Condiments',
];

export function FoodDatabasePage() {
  const { user, notify } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'worker';

  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [compareIds, setCompareIds] = useState<number[]>([]);

  // Add/Edit food modal
  const [foodModal, setFoodModal] = useState(false);
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [form, setForm] = useState({
    name: '',
    local_name: '',
    category: 'Cereals & Millets',
    region: 'Pan-Indian',
    reference_qty_g: '100',
    calories_kcal: '',
    protein_g: '',
    carbs_g: '',
    fat_g: '',
    fibre_g: '',
    calcium_mg: '',
    iron_mg: '',
    estimated_cost_inr: '',
    allergen_tags: '',
    age_min_months: '6',
    source_name: 'Custom Anganwadi Entry',
    source_url: '',
    dataset_version: '1.0',
    verification_status: 'custom_entry',
  });

  // CSV/Excel Import modal
  const [importModal, setImportModal] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FoodItem | null>(null);

  const loadFoods = () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (category !== 'All') qs.set('category', category);
    apiFetch<{ foods: FoodItem[] }>(`/api/foods?${qs.toString()}`)
      .then((res) => setFoods(res.foods))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed to load foods.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFoods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category]);

  const openAddFood = () => {
    setEditing(null);
    setForm({
      name: '',
      local_name: '',
      category: 'Cereals & Millets',
      region: 'Pan-Indian',
      reference_qty_g: '100',
      calories_kcal: '',
      protein_g: '',
      carbs_g: '',
      fat_g: '',
      fibre_g: '',
      calcium_mg: '',
      iron_mg: '',
      estimated_cost_inr: '5',
      allergen_tags: '',
      age_min_months: '6',
      source_name: 'Local Worker Entry',
      source_url: '',
      dataset_version: '1.0',
      verification_status: 'custom_entry',
    });
    setFoodModal(true);
  };

  const openEditFood = (f: FoodItem) => {
    setEditing(f);
    const allergens = (() => {
      try {
        return (JSON.parse(f.allergen_tags || '[]') as string[]).join(', ');
      } catch {
        return '';
      }
    })();
    setForm({
      name: f.name,
      local_name: f.local_name,
      category: f.category,
      region: f.region,
      reference_qty_g: String(f.reference_qty_g),
      calories_kcal: String(f.calories_kcal),
      protein_g: String(f.protein_g),
      carbs_g: String(f.carbs_g),
      fat_g: String(f.fat_g),
      fibre_g: f.fibre_g !== null ? String(f.fibre_g) : '',
      calcium_mg: f.calcium_mg !== null ? String(f.calcium_mg) : '',
      iron_mg: f.iron_mg !== null ? String(f.iron_mg) : '',
      estimated_cost_inr: String(f.estimated_cost_inr),
      allergen_tags: allergens,
      age_min_months: String(f.age_min_months),
      source_name: f.source_name,
      source_url: f.source_url,
      dataset_version: f.dataset_version,
      verification_status: f.verification_status,
    });
    setFoodModal(true);
  };

  const saveFood = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/api/foods/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('Food record updated.', 'success');
      } else {
        await apiFetch('/api/foods', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('Food item added to local database.', 'success');
      }
      setFoodModal(false);
      loadFoods();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/foods/${deleteTarget.id}`, { method: 'DELETE' });
      notify('Food item removed.', 'info');
      setDeleteTarget(null);
      loadFoods();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot delete food item.', 'error');
      setDeleteTarget(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<ImportPreview>('/api/foods/import/preview', {
        method: 'POST',
        body: fd,
      });
      setPreview(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to parse file.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const confirmImport = async () => {
    if (!preview || preview.valid_rows.length === 0) return;
    try {
      await apiFetch('/api/foods/import/confirm', {
        method: 'POST',
        body: JSON.stringify({
          dataset_name: preview.file_name,
          file_name: preview.file_name,
          rows: preview.valid_rows,
        }),
      });
      notify(`Imported ${preview.valid_rows.length} food items.`, 'success');
      setImportModal(false);
      setPreview(null);
      loadFoods();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Import failed.', 'error');
    }
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : [...prev.slice(1), id]
    );
  };

  const comparedFoods = foods.filter((f) => compareIds.includes(f.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Indian Food & Ingredient Database</h1>
          <p className="text-sm text-[#64748B]">
            Every record retains its dataset source, version, and verification status (demonstration vs verified reference).
          </p>
        </div>

        {isStaff && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setImportModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
            >
              <Upload className="w-4 h-4" /> Import CSV / Excel
            </button>
            <button
              type="button"
              onClick={openAddFood}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
            >
              <Plus className="w-4 h-4" /> Add Custom Food
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by English/Indian name or region..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by food category"
          className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Food Comparison Chart */}
      {comparedFoods.length >= 2 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Nutrient Comparison (per reference quantity)</h2>
              <p className="text-xs text-[#64748B]">Comparing {comparedFoods.map((f) => f.name).join(' vs ')}</p>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs text-[#0284C7] hover:underline"
            >
              Clear Comparison
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparedFoods.map((f) => ({
                  name: f.name.split('(')[0].trim(),
                  Protein_g: f.protein_g,
                  Fat_g: f.fat_g,
                  Iron_mg: f.iron_mg ?? 0,
                  Calories_div10: Math.round(f.calories_kcal / 10),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Protein_g" fill="#0284C7" name="Protein (g)" />
                <Bar dataKey="Iron_mg" fill="#D97706" name="Iron (mg)" />
                <Bar dataKey="Calories_div10" fill="#38BDF8" name="Energy (kcal / 10)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingRows rows={6} />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-3 py-3">Compare</th>
                  <th className="px-4 py-3">Food & Local Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Kcal / 100g</th>
                  <th className="px-4 py-3 text-right">Prot (g)</th>
                  <th className="px-4 py-3 text-right">Ca (mg)</th>
                  <th className="px-4 py-3 text-right">Fe (mg)</th>
                  <th className="px-4 py-3 text-right">Cost (₹)</th>
                  <th className="px-4 py-3">Source & Status</th>
                  {isStaff && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {foods.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F0F9FF]/50">
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(f.id)}
                        onChange={() => toggleCompare(f.id)}
                        aria-label={`Compare ${f.name}`}
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[#0F172A]">{f.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {f.local_name || f.region} · Min age {f.age_min_months}m
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#64748B]">{f.category}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">{f.calories_kcal}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{f.protein_g}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{f.calcium_mg ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{f.iron_mg ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">₹{f.estimated_cost_inr}</td>
                    <td className="px-4 py-2.5 text-xs text-[#64748B]">
                      <p className="text-[#0F172A]">{f.verification_status.replace('_', ' ')}</p>
                      <p className="truncate max-w-[180px]" title={f.source_name}>
                        {f.source_name}
                      </p>
                    </td>
                    {isStaff && (
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditFood(f)}
                          aria-label={`Edit ${f.name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#0284C7]"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(f)}
                          aria-label={`Delete ${f.name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Food Modal */}
      <Modal
        open={foodModal}
        onClose={() => setFoodModal(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Custom Food Record'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveFood} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Food Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Local / Indian Name</label>
              <input
                value={form.local_name}
                onChange={(e) => setForm({ ...form, local_name: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <input
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Calories (kcal)</label>
              <input
                required
                type="number"
                step="0.1"
                value={form.calories_kcal}
                onChange={(e) => setForm({ ...form, calories_kcal: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Protein (g)</label>
              <input
                required
                type="number"
                step="0.1"
                value={form.protein_g}
                onChange={(e) => setForm({ ...form, protein_g: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Carbs (g)</label>
              <input
                required
                type="number"
                step="0.1"
                value={form.carbs_g}
                onChange={(e) => setForm({ ...form, carbs_g: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Fat (g)</label>
              <input
                required
                type="number"
                step="0.1"
                value={form.fat_g}
                onChange={(e) => setForm({ ...form, fat_g: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Calcium (mg)</label>
              <input
                type="number"
                step="0.1"
                value={form.calcium_mg}
                onChange={(e) => setForm({ ...form, calcium_mg: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Iron (mg)</label>
              <input
                type="number"
                step="0.1"
                value={form.iron_mg}
                onChange={(e) => setForm({ ...form, iron_mg: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Est. Cost (INR)</label>
              <input
                type="number"
                step="0.5"
                value={form.estimated_cost_inr}
                onChange={(e) => setForm({ ...form, estimated_cost_inr: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Min Age (months)</label>
              <input
                type="number"
                min={6}
                value={form.age_min_months}
                onChange={(e) => setForm({ ...form, age_min_months: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Source Name</label>
              <input
                required
                value={form.source_name}
                onChange={(e) => setForm({ ...form, source_name: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Verification Status</label>
              <select
                value={form.verification_status}
                onChange={(e) => setForm({ ...form, verification_status: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              >
                <option value="custom_entry">Custom Entry</option>
                <option value="verified_reference">Verified Reference</option>
                <option value="demonstration_data">Demonstration Data</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setFoodModal(false)} className="px-4 py-2 border border-[#E2E8F0] rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 font-semibold text-white bg-[#0284C7] rounded-lg">
              Save Food Item
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV/Excel Dataset Import Modal */}
      <Modal
        open={importModal}
        onClose={() => setImportModal(false)}
        title="Import Food Composition Dataset (CSV / Excel)"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4 text-sm">
          <div className="bg-[#F0F9FF] border border-[#E0F2FE] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#64748B]">
              <p className="font-semibold text-[#0F172A]">Required columns:</p>
              <p>name, category, calories_kcal, protein_g, carbs_g, fat_g (plus optional micronutrients & source metadata)</p>
            </div>
            <button
              type="button"
              onClick={() => apiDownload('/api/foods/template', 'food_dataset_template.csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0284C7] bg-white border border-[#E0F2FE] rounded-lg shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV Template
            </button>
          </div>

          <div>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileUpload}
              className="block w-full text-sm text-[#64748B] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#E0F2FE] file:text-[#0284C7]"
            />
            {uploading && <p className="text-xs text-[#0284C7] mt-2">Validating spreadsheet...</p>}
          </div>

          {preview && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-4 text-xs tabular-nums">
                <span className="font-semibold text-[#0F172A]">File: {preview.file_name}</span>
                <span className="text-[#16A34A]">Valid rows: {preview.valid_count}</span>
                <span className="text-[#DC2626]">Errors: {preview.error_count}</span>
              </div>

              {preview.errors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-[#DC2626] max-h-28 overflow-y-auto">
                  {preview.errors.map((err, i) => (
                    <p key={i}>
                      Row {err.row_number}: {err.message}
                    </p>
                  ))}
                </div>
              )}

              {preview.valid_rows.length > 0 && (
                <div className="border border-[#E2E8F0] rounded-lg max-h-56 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F0F9FF] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2 text-right">Kcal</th>
                        <th className="px-3 py-2 text-right">Prot</th>
                        <th className="px-3 py-2">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {preview.valid_rows.slice(0, 20).map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-1.5 font-medium">{String(row.name)}</td>
                          <td className="px-3 py-1.5">{String(row.category)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{String(row.calories_kcal)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{String(row.protein_g)}</td>
                          <td className="px-3 py-1.5">{String(row.source_name)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setImportModal(false)}
                  className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={preview.valid_count === 0}
                  onClick={confirmImport}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0284C7] disabled:opacity-50 rounded-lg"
                >
                  Confirm Import ({preview.valid_count} rows)
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Food Item"
        message={`Delete "${deleteTarget?.name}" from the local food database?`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
