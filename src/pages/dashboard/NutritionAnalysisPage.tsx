import { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { ChildProfile, GrowthRecord } from '../../types';
import { LoadingRows, ScreeningBanner } from '../../components/UiPrimitives';

interface AssessmentDetail {
  child: ChildProfile;
  nutrition_reference: {
    age_bracket: string;
    energy_kcal: number;
    protein_g: number;
    calcium_mg: number;
    iron_mg: number;
    texture_guidance: string;
    safety_rules: string[];
    source_note: string;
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
}

export function NutritionAnalysisPage() {
  const { notify } = useAuth();
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AssessmentDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [dietaryNotes, setDietaryNotes] = useState('');
  const [mealsPerDay, setMealsPerDay] = useState('4');
  const [estCal, setEstCal] = useState('');
  const [estProt, setEstProt] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ children: ChildProfile[] }>('/api/children')
      .then((res) => {
        setChildren(res.children);
        if (res.children[0]) setSelectedId(res.children[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const loadDetail = (cid: number) => {
    apiFetch<AssessmentDetail>(`/api/children/${cid}`)
      .then(setDetail)
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed to load analysis.', 'error'));
  };

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const submitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/children/${selectedId}/assessments`, {
        method: 'POST',
        body: JSON.stringify({
          dietary_notes: dietaryNotes,
          meals_per_day: Number(mealsPerDay),
          estimated_calories_kcal: estCal === '' ? null : Number(estCal),
          estimated_protein_g: estProt === '' ? null : Number(estProt),
          follow_up_suggestions: suggestions,
        }),
      });
      notify('Nutrition assessment saved.', 'success');
      setDietaryNotes('');
      setEstCal('');
      setEstProt('');
      setSuggestions('');
      loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingRows rows={4} />;

  const latestGrowth = detail?.growth_records[detail.growth_records.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Individual Nutrition Analysis</h1>
          <p className="text-sm text-[#64748B]">
            Clearly distinguishes measured anthropometry, recorded dietary estimates, and general food group guidance.
          </p>
        </div>

        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          aria-label="Select child for nutrition analysis"
          className="min-w-[260px] px-3.5 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
        >
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.child_code} · {c.full_name} ({c.age_months}m)
            </option>
          ))}
        </select>
      </div>

      <ScreeningBanner />

      {detail && (
        <>
          {/* Three distinct sections: Measured vs Calculated Estimates vs Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2.5">
              <p className="text-xs font-semibold text-[#0284C7]">1. Measured Anthropometric Data</p>
              <h2 className="text-base font-semibold text-[#0F172A]">Latest Growth Screening</h2>
              {latestGrowth ? (
                <div className="space-y-1.5 text-sm">
                  <p className="tabular-nums">Date: {latestGrowth.measurement_date}</p>
                  <p className="tabular-nums">Weight: {latestGrowth.weight_kg} kg (WFA Z: {latestGrowth.wfa_zscore ?? 'N/A'})</p>
                  <p className="tabular-nums">Height: {latestGrowth.height_cm} cm (HFA Z: {latestGrowth.hfa_zscore ?? 'N/A'})</p>
                  <p className="text-xs text-[#64748B] pt-1">{latestGrowth.screening_summary}</p>
                </div>
              ) : (
                <p className="text-sm text-[#64748B]">No anthropometric measurements recorded yet.</p>
              )}
              <p className="text-[11px] text-[#64748B] pt-2 border-t border-[#E2E8F0]">
                Note: Height and weight alone cannot diagnose specific vitamin or mineral deficiencies.
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2.5">
              <p className="text-xs font-semibold text-[#0284C7]">2. Age Reference Guidance (Estimate)</p>
              <h2 className="text-base font-semibold text-[#0F172A]">{detail.nutrition_reference.age_bracket}</h2>
              <div className="grid grid-cols-2 gap-2 text-sm tabular-nums bg-[#F0F9FF] rounded-lg p-3">
                <div>Energy: <strong>{detail.nutrition_reference.energy_kcal} kcal</strong></div>
                <div>Protein: <strong>{detail.nutrition_reference.protein_g} g</strong></div>
                <div>Calcium: <strong>{detail.nutrition_reference.calcium_mg} mg</strong></div>
                <div>Iron: <strong>{detail.nutrition_reference.iron_mg} mg</strong></div>
              </div>
              <p className="text-xs text-[#64748B]">{detail.nutrition_reference.source_note}</p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2.5">
              <p className="text-xs font-semibold text-[#0284C7]">3. Feeding & Safety Recommendations</p>
              <h2 className="text-base font-semibold text-[#0F172A]">Texture & Practical Guidance</h2>
              <p className="text-sm text-[#0F172A]">{detail.nutrition_reference.texture_guidance}</p>
              <ul className="text-xs text-[#64748B] space-y-1 list-disc list-inside">
                {detail.nutrition_reference.safety_rules.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitAssessment} className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <h3 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
                Record Dietary Recall & Assessment
              </h3>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Dietary Intake Notes</label>
                <textarea
                  rows={3}
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  placeholder="Describe 24-hour foods consumed (e.g. ragi porridge, rice & dal, fruit)..."
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1">Meals / Day</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={mealsPerDay}
                    onChange={(e) => setMealsPerDay(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1">Est. kcal (optional)</label>
                  <input
                    type="number"
                    value={estCal}
                    onChange={(e) => setEstCal(e.target.value)}
                    placeholder="e.g. 920"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1">Est. Protein (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={estProt}
                    onChange={(e) => setEstProt(e.target.value)}
                    placeholder="e.g. 12.5"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Follow-Up Suggestions</label>
                <input
                  value={suggestions}
                  onChange={(e) => setSuggestions(e.target.value)}
                  placeholder="e.g. Add afternoon fruit + repeat check in 15 days"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
              >
                {submitting ? 'Saving Assessment...' : 'Save Nutrition Assessment'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <h3 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
                Assessment History
              </h3>
              {detail.nutrition_assessments.length === 0 ? (
                <p className="text-sm text-[#64748B]">No assessments logged for this child yet.</p>
              ) : (
                <div className="space-y-4">
                  {detail.nutrition_assessments.map((na) => {
                    const gaps = (() => {
                      try {
                        return JSON.parse(na.potential_gaps) as string[];
                      } catch {
                        return [];
                      }
                    })();
                    const groups = (() => {
                      try {
                        return JSON.parse(na.recommended_food_groups) as string[];
                      } catch {
                        return [];
                      }
                    })();
                    return (
                      <div key={na.id} className="border border-[#E2E8F0] rounded-lg p-4 space-y-2 text-sm">
                        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
                          <span className="font-semibold text-[#0284C7]">Date: {na.assessment_date}</span>
                          <span>
                            {na.estimated_calories_kcal !== null ? `${na.estimated_calories_kcal} kcal` : 'Intake kcal not recorded'} ·{' '}
                            {na.estimated_protein_g !== null ? `${na.estimated_protein_g} g protein` : 'Protein not recorded'}
                          </span>
                        </div>
                        {na.dietary_notes && <p className="text-[#0F172A]">{na.dietary_notes}</p>}
                        {gaps.length > 0 && (
                          <div className="text-xs text-[#64748B]">
                            <strong className="text-[#0F172A]">Potential Gaps:</strong> {gaps.join(' · ')}
                          </div>
                        )}
                        {groups.length > 0 && (
                          <div className="text-xs text-[#64748B]">
                            <strong className="text-[#0F172A]">Recommended Food Groups:</strong> {groups.join(', ')}
                          </div>
                        )}
                        <p className="text-xs text-[#0F172A] bg-[#F0F9FF] rounded p-2.5">{na.follow_up_suggestions}</p>
                        <p className="text-[11px] text-[#64748B]">{na.data_basis_note}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
