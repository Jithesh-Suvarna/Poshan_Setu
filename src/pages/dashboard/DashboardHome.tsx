import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertCircle, Baby, Bell, CheckCircle2, KeyRound, Utensils } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingRows, ScreeningBanner } from '../../components/UiPrimitives';

interface WorkerDashboardData {
  role: 'admin' | 'worker';
  kpis: {
    total_children: number;
    children_with_growth: number;
    children_requiring_follow_up: number;
    total_meal_distributions: number;
  };
  charts: {
    screening_status: Array<{ name: string; value: number }>;
    age_groups: Array<{ name: string; value: number }>;
    meal_distributions_by_type: Array<{ meal_type: string; count: number }>;
    monthly_measurements: Array<{ month: string; measurements: number; flagged: number }>;
    centre_distribution: Array<{ name: string; children: number }>;
  };
  recent_measurements: Array<{
    id: number;
    child_id: number;
    child_name: string;
    child_code: string;
    measurement_date: string;
    weight_kg: number;
    height_cm: number;
    wfa_zscore: number | null;
    requires_follow_up: number;
  }>;
  recent_activities: Array<{
    id: number;
    action: string;
    entity_type: string;
    details: string;
    actor_name: string | null;
    created_at: string;
  }>;
  open_follow_ups: Array<{
    id: number;
    child_id: number;
    child_name: string;
    child_code: string;
    centre_name: string;
    priority: string;
    due_date: string;
    reason: string;
  }>;
}

interface ParentDashboardData {
  role: 'parent';
  unread_notifications: number;
  linked_children: Array<{
    id: number;
    child_code: string;
    full_name: string;
    gender: string;
    age_months: number;
    centre_name: string;
    latest_growth: {
      measurement_date: string;
      weight_kg: number;
      height_cm: number;
      screening_summary: string;
      requires_follow_up: number;
    } | null;
    latest_meal_plan: {
      id: number;
      plan_title: string;
      total_calories_kcal: number;
      total_estimated_cost_inr: number;
    } | null;
    open_follow_ups: number;
  }>;
}

const PIE_COLORS = ['#0284C7', '#D97706', '#94A3B8'];

export function DashboardHome() {
  const { user, notify, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<WorkerDashboardData | ParentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [childKeyInput, setChildKeyInput] = useState('');
  const [parentPhoneInput, setParentPhoneInput] = useState(user?.phone || '');
  const [linkingChild, setLinkingChild] = useState(false);
  const [linkError, setLinkError] = useState('');

  const loadSummary = () => {
    setLoading(true);
    apiFetch<WorkerDashboardData | ParentDashboardData>('/api/dashboard/summary')
      .then(setData)
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed to load dashboard.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !data) {
    return <LoadingRows rows={5} />;
  }

  const handleParentLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError('');
    if (!childKeyInput.trim() || !parentPhoneInput.trim()) {
      setLinkError('Enter the Child Key given by your worker and your registered mobile number.');
      return;
    }
    setLinkingChild(true);
    try {
      const res = await apiFetch<{ child_id: number; child_code: string; child_name: string }>(
        '/api/parent/link-child',
        {
          method: 'POST',
          body: JSON.stringify({
            child_code: childKeyInput.trim(),
            parent_phone: parentPhoneInput.trim(),
          }),
        }
      );
      notify(`Linked to ${res.child_name} (${res.child_code}). Opening detailed analysis.`, 'success');
      await refreshUser().catch(() => {});
      navigate(`/app/children/${res.child_id}`);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Unable to link child.');
    } finally {
      setLinkingChild(false);
    }
  };

  if (data.role === 'parent') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Welcome, {user?.full_name}</h1>
            <p className="text-sm text-[#64748B]">
              View detailed growth analysis, daily Indian meal plans, and reminders for your linked children.
            </p>
          </div>
          <Link
            to="/app/notifications"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0284C7] bg-white border border-[#E2E8F0] rounded-lg hover:border-[#38BDF8] tabular-nums"
          >
            <Bell className="w-4 h-4" />
            <span>{data.unread_notifications} Unread Updates</span>
          </Link>
        </div>

        <ScreeningBanner />

        <form
          onSubmit={handleParentLinkChild}
          className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-[#E0F2FE] text-[#0284C7] shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Link Child with Worker Key (e.g. AWC-2026-001)
              </h2>
              <p className="text-xs text-[#64748B]">
                Enter the Child Key given by your Anganwadi worker and your registered parent mobile to open your child’s detailed analysis.
              </p>
            </div>
          </div>

          {linkError && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2 text-xs text-[#DC2626]" role="alert">
              {linkError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Child Key</label>
              <input
                type="text"
                value={childKeyInput}
                onChange={(e) => setChildKeyInput(e.target.value)}
                placeholder="AWC-2026-001"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Registered Parent Mobile</label>
              <input
                type="text"
                value={parentPhoneInput}
                onChange={(e) => setParentPhoneInput(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <button
              type="submit"
              disabled={linkingChild}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {linkingChild ? 'Linking...' : 'Link & Open Analysis'}
            </button>
          </div>
        </form>

        {data.linked_children.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center space-y-2">
            <h2 className="text-base font-semibold text-[#0F172A]">No Children Linked Yet</h2>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              Use the Child Key provided by your Anganwadi worker above to link your child and view their detailed growth and nutrition analysis.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.linked_children.map((ch) => (
              <div key={ch.id} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      <span className="font-mono font-semibold text-[#0284C7]">{ch.child_code}</span> · {ch.age_months} months · {ch.centre_name}
                    </p>
                    <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">{ch.full_name}</h2>
                  </div>
                  <Link
                    to={`/app/children/${ch.id}`}
                    className="text-xs font-semibold text-[#0284C7] hover:underline whitespace-nowrap"
                  >
                    Detailed Analysis
                  </Link>
                </div>

                {ch.latest_growth ? (
                  <div className="grid grid-cols-3 gap-3 text-center bg-[#F0F9FF] rounded-lg p-3">
                    <div>
                      <p className="text-base font-bold text-[#0F172A] tabular-nums">{ch.latest_growth.weight_kg} kg</p>
                      <p className="text-[11px] text-[#64748B]">Weight</p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-[#0F172A] tabular-nums">{ch.latest_growth.height_cm} cm</p>
                      <p className="text-[11px] text-[#64748B]">Height</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#0F172A] tabular-nums">{ch.latest_growth.measurement_date}</p>
                      <p className="text-[11px] text-[#64748B]">Last Checked</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#64748B]">No growth measurements logged yet.</p>
                )}

                {ch.latest_growth && (
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {ch.latest_growth.requires_follow_up ? (
                      <span className="text-[#D97706] font-medium">Follow-up recommended: </span>
                    ) : (
                      <span className="text-[#16A34A] font-medium">Routine check: </span>
                    )}
                    {ch.latest_growth.screening_summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E2E8F0]">
                  <Link
                    to={`/app/children/${ch.id}`}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
                  >
                    Detailed Child Analysis
                  </Link>
                  <Link
                    to="/app/growth"
                    className="px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
                  >
                    Growth Chart
                  </Link>
                  <Link
                    to="/app/meal-planner"
                    className="px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
                  >
                    Meal Plans
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const updateFollowUp = async (id: number, status: 'scheduled' | 'completed') => {
    try {
      await apiFetch(`/api/follow-ups/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Follow-up marked as ${status}.`, 'success');
      loadSummary();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {data.role === 'admin' ? 'Administrator Overview' : 'Anganwadi Worker Dashboard'}
          </h1>
          <p className="text-sm text-[#64748B]">
            Live summary from local SQLite records across enrolled children, growth screenings, and meals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/app/children"
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg whitespace-nowrap"
          >
            Register Child
          </Link>
          <Link
            to="/app/growth"
            className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg whitespace-nowrap"
          >
            Record Growth
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Total Registered Children</p>
            <p className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">{data.kpis.total_children}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-[#E0F2FE] text-[#0284C7]">
            <Baby className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Requiring Follow-Up</p>
            <p className="text-3xl font-bold text-[#D97706] mt-1 tabular-nums">
              {data.kpis.children_requiring_follow_up}
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 text-[#D97706]">
            <AlertCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">With Growth Records</p>
            <p className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">{data.kpis.children_with_growth}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-[#E0F2FE] text-[#0284C7]">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Meals Distributed</p>
            <p className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">
              {data.kpis.total_meal_distributions}
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-[#E0F2FE] text-[#0284C7]">
            <Utensils className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">WHO Screening Distribution</h2>
          <p className="text-xs text-[#64748B] mb-4">Latest anthropometric check per child</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts.screening_status}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {data.charts.screening_status.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-3 justify-center text-xs text-[#64748B] pt-2">
            {data.charts.screening_status.map((item, idx) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                {item.name}: {item.value}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">Age Group Distribution</h2>
          <p className="text-xs text-[#64748B] mb-4">Enrolled children (6 months – 6 years)</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.age_groups}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="value" fill="#38BDF8" radius={[6, 6, 0, 0]} name="Children" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">Monthly Growth Measurements</h2>
          <p className="text-xs text-[#64748B] mb-4">Screenings vs flagged follow-ups</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.charts.monthly_measurements}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Line type="monotone" dataKey="measurements" stroke="#0284C7" strokeWidth={2} name="Total Screenings" />
                <Line type="monotone" dataKey="flagged" stroke="#D97706" strokeWidth={2} name="Follow-Up Flagged" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Meal Distributions & Centre Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">Meal Distribution Summary</h2>
          <p className="text-xs text-[#64748B] mb-4">Servings recorded by meal slot / ration type</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.meal_distributions_by_type}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="meal_type" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0284C7" radius={[6, 6, 0, 0]} name="Servings" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-1">Open Follow-Up Alerts</h2>
          <p className="text-xs text-[#64748B] mb-3">Flagged screenings awaiting worker/PHC review</p>
          {data.open_follow_ups.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#64748B]">No pending follow-ups.</div>
          ) : (
            <div className="divide-y divide-[#E2E8F0] max-h-56 overflow-y-auto">
              {data.open_follow_ups.map((fu) => (
                <div key={fu.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/app/children/${fu.child_id}`} className="text-sm font-semibold text-[#0284C7] hover:underline">
                      {fu.child_name} ({fu.child_code})
                    </Link>
                    <p className="text-xs text-[#64748B] truncate">{fu.reason}</p>
                    <p className="text-[11px] text-[#64748B] tabular-nums">
                      Due: {fu.due_date} · Priority: {fu.priority.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateFollowUp(fu.id, 'completed')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#16A34A] border border-[#E2E8F0] rounded-lg hover:bg-green-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Measurements & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Recent Growth Measurements</h2>
            <Link to="/app/growth" className="text-xs font-medium text-[#0284C7] hover:underline">
              Open Growth Module
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Child</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium text-right">Weight</th>
                  <th className="px-4 py-2.5 font-medium text-right">Height</th>
                  <th className="px-4 py-2.5 font-medium text-right">WFA Z</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.recent_measurements.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F0F9FF]/50">
                    <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                      <Link to={`/app/children/${m.child_id}`} className="hover:text-[#0284C7]">
                        {m.child_name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-[#64748B] tabular-nums">{m.measurement_date}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{m.weight_kg} kg</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{m.height_cm} cm</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                      {m.wfa_zscore !== null ? m.wfa_zscore.toFixed(2) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Recent System Activity</h2>
          <div className="divide-y divide-[#E2E8F0]">
            {data.recent_activities.map((act) => (
              <div key={act.id} className="py-2.5 text-xs">
                <p className="font-medium text-[#0F172A]">
                  {act.action.replace(/_/g, ' ')} · <span className="text-[#64748B]">{act.details}</span>
                </p>
                <p className="text-[#64748B] mt-0.5 tabular-nums">
                  {act.actor_name || 'System'} · {act.created_at}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ScreeningBanner />
    </div>
  );
}
