import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { Centre, ChildProfile, MealDistribution } from '../../types';
import { LoadingRows } from '../../components/UiPrimitives';

export function MealDistributionPage() {
  const { notify } = useAuth();
  const [distributions, setDistributions] = useState<MealDistribution[]>([]);
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [centres, setCentres] = useState<Centre[]>([]);
  const [loading, setLoading] = useState(true);

  const [dateFilter, setDateFilter] = useState('');
  const [centreFilter, setCentreFilter] = useState('');
  const [mealFilter, setMealFilter] = useState('All');

  const [form, setForm] = useState({
    distribution_date: new Date().toISOString().slice(0, 10),
    child_id: '',
    meal_type: 'lunch',
    menu_item: 'Moong Dal Vegetable Khichdi with Curd',
    quantity_served: '1 bowl (180 g)',
    attendance_status: 'present',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (dateFilter) qs.set('date', dateFilter);
      if (centreFilter) qs.set('centre_id', centreFilter);
      if (mealFilter !== 'All') qs.set('meal_type', mealFilter);

      const [distRes, childRes, centreRes] = await Promise.all([
        apiFetch<{ distributions: MealDistribution[] }>(`/api/distributions?${qs.toString()}`),
        apiFetch<{ children: ChildProfile[] }>('/api/children'),
        apiFetch<{ centres: Centre[] }>('/api/centres'),
      ]);
      setDistributions(distRes.distributions);
      setChildren(childRes.children);
      setCentres(centreRes.centres);
      if (!form.child_id && childRes.children[0]) {
        setForm((prev) => ({ ...prev, child_id: String(childRes.children[0].id) }));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load meal distributions.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFilter, centreFilter, mealFilter]);

  const submitDistribution = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/distributions', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          child_id: Number(form.child_id),
        }),
      });
      notify('Meal distribution logged.', 'success');
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log meal.', 'error');
    }
  };

  const deleteItem = async (id: number) => {
    try {
      await apiFetch(`/api/distributions/${id}`, { method: 'DELETE' });
      notify('Distribution record removed.', 'info');
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const mealCounts = distributions.reduce<Record<string, number>>((acc, d) => {
    acc[d.meal_type] = (acc[d.meal_type] || 0) + 1;
    return acc;
  }, {});
  const chartData = Object.entries(mealCounts).map(([meal_type, count]) => ({ meal_type, count }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Daily Meal Distribution & Attendance</h1>
        <p className="text-sm text-[#64748B]">
          Log child-wise cooked meals and Take-Home Rations (THR) and monitor monthly totals.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={submitDistribution} className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3 text-sm">
          <h2 className="font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">Record Meal Serving</h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={form.distribution_date}
                onChange={(e) => setForm({ ...form, distribution_date: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Meal Type</label>
              <select
                value={form.meal_type}
                onChange={(e) => setForm({ ...form, meal_type: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              >
                <option value="breakfast">Breakfast</option>
                <option value="morning_snack">Morning Snack</option>
                <option value="lunch">Lunch</option>
                <option value="evening_snack">Evening Snack</option>
                <option value="take_home_ration">Take-Home Ration (THR)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Child</label>
            <select
              required
              value={form.child_id}
              onChange={(e) => setForm({ ...form, child_id: e.target.value })}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.child_code} · {c.full_name} ({c.centre_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Menu Item / Ration</label>
            <input
              required
              value={form.menu_item}
              onChange={(e) => setForm({ ...form, menu_item: e.target.value })}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Quantity Served</label>
              <input
                required
                value={form.quantity_served}
                onChange={(e) => setForm({ ...form, quantity_served: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Attendance</label>
              <select
                value={form.attendance_status}
                onChange={(e) => setForm({ ...form, attendance_status: e.target.value })}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
              >
                <option value="present">Present</option>
                <option value="take_home">Take-Home</option>
                <option value="absent">Absent</option>
              </select>
            </div>
          </div>

          <button type="submit" className="w-full py-2.5 font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg">
            Log Distribution
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Filtered Meal Distribution Breakdown</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="meal_type" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0284C7" radius={[6, 6, 0, 0]} name="Servings" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters & History Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap gap-3 items-center">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="px-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg"
          />
          <select
            value={centreFilter}
            onChange={(e) => setCentreFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg"
          >
            <option value="">All Centres</option>
            {centres.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg"
          >
            <option value="All">All Meal Types</option>
            <option value="breakfast">Breakfast</option>
            <option value="morning_snack">Morning Snack</option>
            <option value="lunch">Lunch</option>
            <option value="evening_snack">Evening Snack</option>
            <option value="take_home_ration">Take-Home Ration</option>
          </select>
          {(dateFilter || centreFilter || mealFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setDateFilter('');
                setCentreFilter('');
                setMealFilter('All');
              }}
              className="text-xs font-medium text-[#0284C7] hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        {loading ? (
          <LoadingRows rows={4} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Child</th>
                  <th className="px-4 py-2.5">Centre</th>
                  <th className="px-4 py-2.5">Meal & Menu</th>
                  <th className="px-4 py-2.5">Quantity</th>
                  <th className="px-4 py-2.5">Attendance</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {distributions.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 tabular-nums">{d.distribution_date}</td>
                    <td className="px-4 py-2.5 font-medium">{d.child_name}</td>
                    <td className="px-4 py-2.5 text-xs text-[#64748B]">{d.centre_name}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs text-[#0284C7] capitalize">{d.meal_type.replace('_', ' ')}</span> · {d.menu_item}
                    </td>
                    <td className="px-4 py-2.5 text-xs tabular-nums">{d.quantity_served}</td>
                    <td className="px-4 py-2.5 text-xs capitalize">{d.attendance_status.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteItem(d.id)}
                        aria-label="Delete distribution"
                        className="p-1 text-[#64748B] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
