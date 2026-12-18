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
import { ArrowLeft } from 'lucide-react';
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

  const { child, growth_records, nutrition_assessments, meal_plans, meal_distributions, follow_ups } = detail;
  const latest = growth_records[growth_records.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/app/children" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Children
          </Link>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {child.full_name} <span className="text-base font-mono text-[#64748B]">({child.child_code})</span>
          </h1>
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
          <p><span className="text-[#64748B]">Parent:</span> {child.parent_name}</p>
          <p className="tabular-nums"><span className="text-[#64748B]">Phone:</span> {child.parent_phone}</p>
          <p><span className="text-[#64748B]">Address:</span> {child.village_address}</p>
          <p><span className="text-[#64748B]">Dietary Preference:</span> {child.dietary_preference}</p>
          <p>
            <span className="text-[#64748B]">Allergies:</span>{' '}
            {child.allergies.length > 0 ? child.allergies.join(', ') : 'None recorded'}
          </p>
          {child.notes && <p className="text-xs text-[#64748B] pt-1">{child.notes}</p>}
        </div>

        <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <h2 className="font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">Latest Growth Screening</h2>
          {latest ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center bg-[#F0F9FF] rounded-lg p-3">
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.weight_kg} kg</p>
                  <p className="text-xs text-[#64748B]">WFA Z: {latest.wfa_zscore ?? 'N/A'}</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.height_cm} cm</p>
                  <p className="text-xs text-[#64748B]">HFA Z: {latest.hfa_zscore ?? 'N/A'}</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.wfh_zscore ?? 'N/A'}</p>
                  <p className="text-xs text-[#64748B]">WFH Z-Score</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A] tabular-nums">{latest.bmi ?? 'N/A'}</p>
                  <p className="text-xs text-[#64748B]">BMI ({latest.measurement_date})</p>
                </div>
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">{latest.screening_summary}</p>
            </>
          ) : (
            <p className="text-sm text-[#64748B]">No growth measurements recorded yet.</p>
          )}
        </div>
      </div>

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
              {nutrition_assessments.map((na) => (
                <div key={na.id} className="bg-[#F0F9FF] rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-[#0F172A] tabular-nums">Assessment · {na.assessment_date}</p>
                  <p className="text-[#64748B]">{na.dietary_notes || 'No notes'}</p>
                  <p className="text-[#0F172A]">{na.follow_up_suggestions}</p>
                </div>
              ))}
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
