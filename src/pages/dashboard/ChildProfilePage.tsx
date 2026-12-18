import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Check, Copy, KeyRound } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type {
  ChildProfile,
  FollowUpItem,
  GrowthRecord,
  MealDistribution,
  SavedMealPlan,
} from '../../types';
import { LoadingRows, ScreeningBanner } from '../../components/UiPrimitives';

interface ChildDetailResponse {
  child: ChildProfile;
  nutrition_reference: {
    age_bracket: string;
    energy_kcal: number;
    protein_g: number;
    calcium_mg: number;
    iron_mg: number;
    texture_guidance: string;
    safety_rules: string[];
  };
  growth_records: GrowthRecord[];
  nutrition_assessments: Array<{
    id: number;
    assessment_date: string;
    dietary_notes: string;
    estimated_calories_kcal: number | null;
    estimated_protein_g: number | null;
    potential_gaps: string;
    recommended_food_groups: string;
    follow_up_suggestions: string;
    data_basis_note: string;
  }>;
  meal_plans: SavedMealPlan[];
  meal_distributions: MealDistribution[];
  follow_ups: FollowUpItem[];
}

export function ChildProfilePage() {
  const { id } = useParams();
  const { notify } = useAuth();
  const [detail, setDetail] = useState<ChildDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiFetch<ChildDetailResponse>(`/api/children/${id}`)
      .then(setDetail)
      .catch((err) => notify(err instanceof Error ? err.message : 'Unable to load child profile.', 'error'))
      .finally(() => setLoading(false));
  }, [id, notify]);

  if (loading) return <LoadingRows rows={5} />;
  if (!detail) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center">
        <p className="text-sm text-[#64748B]">Child profile unavailable or access restricted.</p>
        <Link to="/app/children" className="text-sm font-semibold text-[#0284C7] hover:underline mt-2 inline-block">
          Back to Children
        </Link>
      </div>
    );
  }

  const {
    child,
    nutrition_reference,
    growth_records,
    nutrition_assessments,
    meal_plans,
    meal_distributions,
    follow_ups,
  } = detail;
  const latest = growth_records[growth_records.length - 1];

  const parseJsonList = (raw: string): string[] => {
    try {
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  };

  const handleCopyKey = () => {
    navigator.clipboard?.writeText(child.child_code).catch(() => {});
    setCopiedKey(true);
    notify(`Copied Child Key ${child.child_code}`, 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/app/children" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Children
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[#0F172A]">{child.full_name}</h1>
            <button
              type="button"
              onClick={handleCopyKey}
              title="Copy Child Key"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-semibold text-[#0284C7] bg-[#F0F9FF] border border-[#E0F2FE] hover:border-[#38BDF8] rounded-md"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{child.child_code}</span>
              {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
          <p className="text-xs text-[#64748B] tabular-nums">
            {child.gender === 'male' ? 'Boy' : 'Girl'} · DOB: {child.date_of_birth} · Age: {child.age_months} months ·{' '}
            {child.centre_name}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/app/growth?child_id=${child.id}`}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
          >
            Growth Monitoring
          </Link>
          <Link
            to={`/app/meal-planner?child_id=${child.id}`}
            className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
          >
            Meal Plans
          </Link>
        </div>
      </div>

      {/* Personal, Parent & Latest Screening Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2 text-sm">
          <h2 className="font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">Personal & Parent Details</h2>
          <p><span className="text-[#64748B]">Child Key:</span> <span className="font-mono font-semibold text-[#0284C7]">{child.child_code}</span></p>
          <p><span className="text-[#64748B]">Parent:</span> {child.parent_name}</p>
          <p className="tabular-nums"><span className="text-[#64748B]">Phone:</span> {child.parent_phone}</p>
          <p><span className="text-[#64748B]">Address:</span> {child.village_address}</p>
          <p><span className="text-[#64748B]">Dietary Preference:</span> {child.dietary_preference.replace('_', ' ')}</p>
          <p>
            <span className="text-[#64748B]">Allergies:</span>{' '}
            {child.allergies.length > 0 ? child.allergies.join(', ') : 'None recorded'}
          </p>
          {child.notes && <p className="text-xs text-[#64748B] pt-1">{child.notes}</p>}
        </div>

        <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
            <h2 className="font-semibold text-[#0F172A]">Detailed WHO Growth Screening Analysis</h2>
            {latest && (
              <span className="text-xs text-[#64748B] tabular-nums">
                Measured {latest.measurement_date} · {latest.measurement_method.replace('_', ' ')}
              </span>
            )}
          </div>
          {latest ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center bg-[#F0F9FF] rounded-lg p-3">
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.weight_kg} kg</p>
                  <p className="text-xs text-[#0284C7] font-medium tabular-nums">WFA Z: {latest.wfa_zscore ?? 'N/A'}</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{latest.wfa_status}</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.height_cm} cm</p>
                  <p className="text-xs text-[#0284C7] font-medium tabular-nums">HFA Z: {latest.hfa_zscore ?? 'N/A'}</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{latest.hfa_status}</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.wfh_zscore ?? 'N/A'}</p>
                  <p className="text-xs text-[#0284C7] font-medium">WFH Z-Score</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{latest.wfh_status}</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.bmi ?? 'N/A'}</p>
                  <p className="text-xs text-[#0284C7] font-medium tabular-nums">
                    BMI {latest.bmi_zscore !== null ? `(Z: ${latest.bmi_zscore})` : ''}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {latest.requires_follow_up ? 'Follow-up flagged' : 'Routine monitoring'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#0F172A] leading-relaxed">{latest.screening_summary}</p>
              <p className="text-[11px] text-[#64748B]">{latest.reference_standard_note}</p>
            </>
          ) : (
            <p className="text-sm text-[#64748B]">No growth measurements recorded yet.</p>
          )}
        </div>
      </div>

      {/* Age-Specific Daily Nutrition Reference */}
      {nutrition_reference && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Daily Nutrition Reference & Feeding Guidance ({nutrition_reference.age_bracket})
            </h2>
            <span className="text-xs text-[#64748B]">ICMR-NIN / WHO IYCF General Reference</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-[#F0F9FF] rounded-lg p-3">
              <p className="text-lg font-bold text-[#0284C7] tabular-nums">{nutrition_reference.energy_kcal} kcal</p>
              <p className="text-[11px] text-[#64748B]">Daily Energy Target</p>
            </div>
            <div className="bg-[#F0F9FF] rounded-lg p-3">
              <p className="text-lg font-bold text-[#0284C7] tabular-nums">{nutrition_reference.protein_g} g</p>
              <p className="text-[11px] text-[#64748B]">Daily Protein Target</p>
            </div>
            <div className="bg-[#F0F9FF] rounded-lg p-3">
              <p className="text-lg font-bold text-[#0284C7] tabular-nums">{nutrition_reference.calcium_mg} mg</p>
              <p className="text-[11px] text-[#64748B]">Daily Calcium Target</p>
            </div>
            <div className="bg-[#F0F9FF] rounded-lg p-3">
              <p className="text-lg font-bold text-[#0284C7] tabular-nums">{nutrition_reference.iron_mg} mg</p>
              <p className="text-[11px] text-[#64748B]">Daily Iron Target</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold text-[#0F172A] mb-1">Age-Appropriate Texture & Meal Frequency</p>
              <p className="text-[#64748B] leading-relaxed">{nutrition_reference.texture_guidance}</p>
            </div>
            <div>
              <p className="font-semibold text-[#0F172A] mb-1">Key Feeding & Safety Guidance</p>
              <ul className="list-disc pl-4 text-[#64748B] space-y-1">
                {nutrition_reference.safety_rules.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Growth Trend Chart */}
      {growth_records.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-3">Weight & Height Trajectory</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growth_records}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="measurement_date" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#0284C7' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#0F172A' }} />
                <Tooltip />
                <Line yAxisId="left" type="monotone" dataKey="weight_kg" stroke="#0284C7" strokeWidth={2} name="Weight (kg)" />
                <Line yAxisId="right" type="monotone" dataKey="height_cm" stroke="#38BDF8" strokeWidth={2} name="Height (cm)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Historical Measurements Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Measurement History</h2>
        </div>
        {growth_records.length === 0 ? (
          <p className="p-5 text-sm text-[#64748B]">No records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Age (m)</th>
                  <th className="px-4 py-2.5 text-right">Weight (kg)</th>
                  <th className="px-4 py-2.5 text-right">Height (cm)</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Screening Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {growth_records.map((gr) => (
                  <tr key={gr.id}>
                    <td className="px-4 py-2.5 tabular-nums">{gr.measurement_date}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{gr.age_months}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{gr.weight_kg}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{gr.height_cm}</td>
                    <td className="px-4 py-2.5 text-xs text-[#64748B]">{gr.measurement_method.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5 text-xs">{gr.wfa_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assessments, Follow-Ups, Distributions, Meal Plans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Nutrition Assessments & Follow-Ups</h2>
          {nutrition_assessments.length === 0 && follow_ups.length === 0 ? (
            <p className="text-sm text-[#64748B]">No assessments or follow-ups recorded.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {nutrition_assessments.map((na) => {
                const gaps = parseJsonList(na.potential_gaps);
                const recGroups = parseJsonList(na.recommended_food_groups);
                return (
                  <div key={na.id} className="bg-[#F0F9FF] rounded-lg p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[#0F172A] tabular-nums">Assessment · {na.assessment_date}</p>
                      {(na.estimated_calories_kcal !== null || na.estimated_protein_g !== null) && (
                        <span className="text-[11px] text-[#0284C7] font-medium tabular-nums">
                          {na.estimated_calories_kcal ?? '—'} kcal · {na.estimated_protein_g ?? '—'}g protein
                        </span>
                      )}
                    </div>
                    {na.dietary_notes && <p className="text-[#64748B]">{na.dietary_notes}</p>}
                    {gaps.length > 0 && (
                      <div>
                        <p className="font-medium text-[#0F172A]">Potential Dietary Gaps:</p>
                        <ul className="list-disc pl-4 text-[#64748B] space-y-0.5 mt-0.5">
                          {gaps.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {recGroups.length > 0 && (
                      <div>
                        <p className="font-medium text-[#0F172A]">Recommended Indian Food Groups:</p>
                        <p className="text-[#64748B] mt-0.5">{recGroups.join(' · ')}</p>
                      </div>
                    )}
                    <p className="text-[#0F172A] font-medium">{na.follow_up_suggestions}</p>
                    {na.data_basis_note && <p className="text-[11px] text-[#64748B]">{na.data_basis_note}</p>}
                  </div>
                );
              })}
              {follow_ups.map((fu) => (
                <div key={fu.id} className="border border-[#E2E8F0] rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-[#0F172A]">
                    Follow-Up ({fu.status}) · Due {fu.due_date}
                  </p>
                  <p className="text-[#64748B]">{fu.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Saved Meal Plans & Recent Distributions</h2>
          {meal_plans.length === 0 && meal_distributions.length === 0 ? (
            <p className="text-sm text-[#64748B]">No saved meal plans or distribution records yet.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {meal_plans.map((mp) => (
                <div key={mp.id} className="bg-[#F0F9FF] rounded-lg p-3">
                  <p className="font-semibold text-[#0F172A]">{mp.plan_title}</p>
                  <p className="text-[#64748B] tabular-nums">
                    {mp.total_calories_kcal} kcal · {mp.total_protein_g}g protein · ₹{mp.total_estimated_cost_inr.toFixed(2)}/day
                  </p>
                </div>
              ))}
              {meal_distributions.slice(0, 5).map((md) => (
                <div key={md.id} className="border border-[#E2E8F0] rounded-lg p-2.5 flex justify-between">
                  <span>{md.menu_item} ({md.meal_type.replace('_', ' ')})</span>
                  <span className="text-[#64748B] tabular-nums">{md.distribution_date}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ScreeningBanner />
    </div>
  );
}
