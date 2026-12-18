import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { ChildProfile, GrowthRecord } from '../../types';
import { LoadingRows, ScreeningBanner } from '../../components/UiPrimitives';

const growthSchema = z.object({
  measurement_date: z.string().min(8, 'Measurement date is required.'),
  weight_kg: z.coerce.number().gt(0.5, 'Enter weight > 0.5 kg').lt(60, 'Weight must be < 60 kg'),
  height_cm: z.coerce.number().gt(35, 'Enter height > 35 cm').lt(160, 'Height must be < 160 cm'),
  measurement_method: z.enum(['recumbent_length', 'standing_height']),
  notes: z.string().optional(),
});

type GrowthForm = z.infer<typeof growthSchema>;

interface WhoRefPoint {
  age_months: number;
  median: number;
  minus_2sd: number;
  plus_2sd: number;
}

export function GrowthMonitoringPage() {
  const { user, notify } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'worker';
  const [searchParams] = useSearchParams();

  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [records, setRecords] = useState<GrowthRecord[]>([]);
  const [whoWfa, setWhoWfa] = useState<WhoRefPoint[]>([]);
  const [whoHfa, setWhoHfa] = useState<WhoRefPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GrowthForm>({
    resolver: zodResolver(growthSchema) as never,
    defaultValues: {
      measurement_date: new Date().toISOString().slice(0, 10),
      measurement_method: 'standing_height',
    },
  });

  useEffect(() => {
    apiFetch<{ children: ChildProfile[] }>('/api/children')
      .then((res) => {
        setChildren(res.children);
        const paramId = Number(searchParams.get('child_id'));
        if (paramId && res.children.some((c) => c.id === paramId)) {
          setSelectedId(paramId);
        } else if (res.children[0]) {
          setSelectedId(res.children[0].id);
        }
      })
      .catch(() => setChildren([]))
      .finally(() => setLoading(false));
  }, [searchParams]);

  const loadChildGrowth = async (cid: number, gender: 'male' | 'female') => {
    try {
      const [detailRes, wfaRes, hfaRes] = await Promise.all([
        apiFetch<{ growth_records: GrowthRecord[] }>(`/api/children/${cid}`),
        apiFetch<{ series: WhoRefPoint[] }>(`/api/growth/who-reference?gender=${gender}&metric=wfa`),
        apiFetch<{ series: WhoRefPoint[] }>(`/api/growth/who-reference?gender=${gender}&metric=hfa`),
      ]);
      setRecords(detailRes.growth_records);
      setWhoWfa(wfaRes.series);
      setWhoHfa(hfaRes.series);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load growth records.', 'error');
    }
  };

  const selectedChild = children.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    if (selectedChild) {
      loadChildGrowth(selectedChild.id, selectedChild.gender);
      reset({
        measurement_date: new Date().toISOString().slice(0, 10),
        measurement_method: selectedChild.age_months < 24 ? 'recumbent_length' : 'standing_height',
        weight_kg: undefined as unknown as number,
        height_cm: undefined as unknown as number,
        notes: '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChild?.id]);

  const onSubmit = async (data: GrowthForm) => {
    if (!selectedChild) return;
    try {
      await apiFetch(`/api/children/${selectedChild.id}/growth`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      notify('Growth measurement evaluated against WHO standards and saved.', 'success');
      loadChildGrowth(selectedChild.id, selectedChild.gender);
      reset({
        measurement_date: new Date().toISOString().slice(0, 10),
        measurement_method: selectedChild.age_months < 24 ? 'recumbent_length' : 'standing_height',
        weight_kg: undefined as unknown as number,
        height_cm: undefined as unknown as number,
        notes: '',
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save measurement.', 'error');
    }
  };

  const deleteRecord = async (rid: number) => {
    if (!selectedChild) return;
    try {
      await apiFetch(`/api/growth/${rid}`, { method: 'DELETE' });
      notify('Measurement removed.', 'info');
      loadChildGrowth(selectedChild.id, selectedChild.gender);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete.', 'error');
    }
  };

  if (loading) return <LoadingRows rows={4} />;

  // Merge WHO reference curve points with child points by age_months for visualization
  const wfaChartData = whoWfa.map((pt) => {
    const match = records.find((r) => Math.abs(r.age_months - pt.age_months) <= 3);
    return {
      age_months: pt.age_months,
      who_median: pt.median,
      who_minus2: pt.minus_2sd,
      who_plus2: pt.plus_2sd,
      child_weight: match ? match.weight_kg : null,
    };
  });

  const latest = records[records.length - 1];
  const prev = records.length > 1 ? records[records.length - 2] : null;
  const weightDelta = latest && prev ? (latest.weight_kg - prev.weight_kg).toFixed(2) : null;
  const heightDelta = latest && prev ? (latest.height_cm - prev.height_cm).toFixed(1) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">WHO Growth Monitoring</h1>
          <p className="text-sm text-[#64748B]">
            Record height/length and weight, evaluate WHO LMS Z-scores, and track monthly trends.
          </p>
        </div>

        <div className="min-w-[260px]">
          <select
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            aria-label="Select child"
            className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
          >
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.child_code} · {c.full_name} ({c.age_months}m)
              </option>
            ))}
          </select>
        </div>
      </div>

      <ScreeningBanner />

      {selectedChild && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {isStaff && (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4"
              >
                <h2 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
                  Record New Measurement
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Measurement Date</label>
                    <input
                      type="date"
                      {...register('measurement_date')}
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                    />
                    {errors.measurement_date && (
                      <p className="text-xs text-[#DC2626] mt-1">{errors.measurement_date.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Method</label>
                    <select
                      {...register('measurement_method')}
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                    >
                      <option value="recumbent_length">Recumbent Length (&lt;24m)</option>
                      <option value="standing_height">Standing Height (≥24m)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      step="0.01"
                      {...register('weight_kg')}
                      placeholder="e.g. 11.8"
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
                    />
                    {errors.weight_kg && <p className="text-xs text-[#DC2626] mt-1">{errors.weight_kg.message}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Height / Length (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      {...register('height_cm')}
                      placeholder="e.g. 88.5"
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
                    />
                    {errors.height_cm && <p className="text-xs text-[#DC2626] mt-1">{errors.height_cm.message}</p>}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1">Measurement Notes</label>
                  <input
                    {...register('notes')}
                    placeholder="Optional field notes"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
                >
                  {isSubmitting ? 'Calculating WHO Indicators...' : 'Save & Calculate WHO Screening'}
                </button>
              </form>
            )}

            {/* Latest Screening Evaluation Card */}
            <div
              className={`${
                isStaff ? 'lg:col-span-7' : 'lg:col-span-12'
              } bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4`}
            >
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <h2 className="text-base font-semibold text-[#0F172A]">Latest WHO Screening Summary</h2>
                {weightDelta !== null && (
                  <span className="text-xs text-[#64748B] tabular-nums">
                    Change since prior check: {Number(weightDelta) >= 0 ? `+${weightDelta}` : weightDelta} kg ·{' '}
                    {Number(heightDelta) >= 0 ? `+${heightDelta}` : heightDelta} cm
                  </span>
                )}
              </div>

              {latest ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#F0F9FF] rounded-lg p-3">
                      <p className="text-xs text-[#64748B]">Weight-for-Age (WFA)</p>
                      <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">
                        {latest.wfa_zscore !== null ? `${latest.wfa_zscore} SD` : 'N/A'}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-1">{latest.wfa_status}</p>
                    </div>
                    <div className="bg-[#F0F9FF] rounded-lg p-3">
                      <p className="text-xs text-[#64748B]">Height-for-Age (HFA)</p>
                      <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">
                        {latest.hfa_zscore !== null ? `${latest.hfa_zscore} SD` : 'N/A'}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-1">{latest.hfa_status}</p>
                    </div>
                    <div className="bg-[#F0F9FF] rounded-lg p-3">
                      <p className="text-xs text-[#64748B]">Weight-for-Height (WFH)</p>
                      <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">
                        {latest.wfh_zscore !== null ? `${latest.wfh_zscore} SD` : 'N/A'}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-1">{latest.wfh_status}</p>
                    </div>
                    <div className="bg-[#F0F9FF] rounded-lg p-3">
                      <p className="text-xs text-[#64748B]">BMI & Age</p>
                      <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">{latest.bmi ?? '—'}</p>
                      <p className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                        BMI Z: {latest.bmi_zscore ?? 'N/A'} · {latest.age_months}m
                      </p>
                    </div>
                  </div>

                  <div
                    className={`rounded-lg px-4 py-3 text-xs leading-relaxed border ${
                      latest.requires_follow_up
                        ? 'bg-amber-50 border-amber-200 text-[#0F172A]'
                        : 'bg-[#F0F9FF] border-[#E0F2FE] text-[#0F172A]'
                    }`}
                  >
                    <strong className="font-semibold">
                      {latest.requires_follow_up ? 'Follow-Up Alert: ' : 'Screening Result: '}
                    </strong>
                    {latest.screening_summary}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#64748B]">Record the first measurement to compute WHO Z-scores.</p>
              )}
            </div>
          </div>

          {/* WHO Comparison Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-1">
                Weight-for-Age vs WHO Reference ({selectedChild.gender === 'male' ? 'Boys' : 'Girls'})
              </h3>
              <p className="text-xs text-[#64748B] mb-4">WHO Median, -2 SD, +2 SD curves (0–72 months)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={wfaChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="age_months" tick={{ fontSize: 11, fill: '#64748B' }} unit="m" />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="kg" />
                    <Tooltip />
                    <Line type="monotone" dataKey="who_plus2" stroke="#94A3B8" strokeDasharray="4 4" dot={false} name="WHO +2 SD" />
                    <Line type="monotone" dataKey="who_median" stroke="#38BDF8" strokeWidth={2} dot={false} name="WHO Median" />
                    <Line type="monotone" dataKey="who_minus2" stroke="#D97706" strokeDasharray="4 4" dot={false} name="WHO -2 SD" />
                    <Line type="monotone" dataKey="child_weight" stroke="#0284C7" strokeWidth={3} connectNulls name={selectedChild.full_name} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-1">
                Height-for-Age Trajectory ({selectedChild.gender === 'male' ? 'Boys' : 'Girls'})
              </h3>
              <p className="text-xs text-[#64748B] mb-4">Recorded height/length across visits vs WHO median</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={whoHfa.map((pt) => {
                      const match = records.find((r) => Math.abs(r.age_months - pt.age_months) <= 3);
                      return {
                        age_months: pt.age_months,
                        who_median: pt.median,
                        who_minus2: pt.minus_2sd,
                        child_height: match ? match.height_cm : null,
                      };
                    })}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="age_months" tick={{ fontSize: 11, fill: '#64748B' }} unit="m" />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="cm" />
                    <Tooltip />
                    <Line type="monotone" dataKey="who_median" stroke="#38BDF8" strokeWidth={2} dot={false} name="WHO Median" />
                    <Line type="monotone" dataKey="who_minus2" stroke="#D97706" strokeDasharray="4 4" dot={false} name="WHO -2 SD" />
                    <Line type="monotone" dataKey="child_height" stroke="#0284C7" strokeWidth={3} connectNulls name={selectedChild.full_name} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Historical Measurements Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-semibold text-[#0F172A]">Historical Growth Measurements</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5 text-right">Age (m)</th>
                    <th className="px-4 py-2.5 text-right">Weight (kg)</th>
                    <th className="px-4 py-2.5 text-right">Height (cm)</th>
                    <th className="px-4 py-2.5 text-right">WFA Z</th>
                    <th className="px-4 py-2.5 text-right">HFA Z</th>
                    <th className="px-4 py-2.5 text-right">WFH Z</th>
                    <th className="px-4 py-2.5">Method & Notes</th>
                    {isStaff && <th className="px-4 py-2.5 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 tabular-nums">{r.measurement_date}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.age_months}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">{r.weight_kg}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.height_cm}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.wfa_zscore ?? '—'}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.hfa_zscore ?? '—'}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.wfh_zscore ?? '—'}</td>
                      <td className="px-4 py-2.5 text-xs text-[#64748B]">
                        {r.measurement_method.replace('_', ' ')} {r.notes ? `· ${r.notes}` : ''}
                      </td>
                      {isStaff && (
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteRecord(r.id)}
                            aria-label="Delete growth record"
                            className="p-1 text-[#64748B] hover:text-[#DC2626]"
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
        </>
      )}
    </div>
  );
}
