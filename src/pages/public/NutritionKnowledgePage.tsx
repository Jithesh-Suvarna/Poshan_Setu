import { SafeImage, ScreeningBanner } from '../../components/UiPrimitives';

export function NutritionKnowledgePage() {
  const ageStages = [
    {
      stage: '6 – 8 Months',
      consistency: 'Smooth mashed, thick porridge, or well-pureed semi-solids',
      frequency: '2–3 complementary meals/day + continued breastfeeding',
      examples: 'Thick ragi porridge, mashed moong dal & rice, mashed sweet potato or ripe banana.',
      caution: 'Do not give honey before 12 months. Avoid added salt, sugar, and whole nuts.',
    },
    {
      stage: '9 – 11 Months',
      consistency: 'Finely chopped, soft mashed family foods & soft finger foods',
      frequency: '3–4 meals/day + 1–2 small snacks + continued breastfeeding',
      examples: 'Soft vegetable khichdi, mashed pumpkin-masoor rice, soft boiled egg yolk/egg, soft papaya pieces.',
      caution: 'Grind or powder roasted groundnuts/seeds thoroughly; never serve whole choking-sized pieces.',
    },
    {
      stage: '12 – 23 Months',
      consistency: 'Softly cooked modified family meals',
      frequency: '3–4 meals/day + 2 nutritious snacks + breastfeeding as desired',
      examples: 'Roti soaked in dal, curd rice with grated carrot, poha with crushed groundnut, sattu banana mash.',
      caution: 'Include 1–2 tsp ghee or healthy oil daily for concentrated energy in small tummies.',
    },
    {
      stage: '2 – 6 Years',
      consistency: 'Complete balanced Indian family meals with varied textures',
      frequency: '3 main meals + 2 structured morning/evening snacks',
      examples: 'Palak paneer roti, ragi til laddu, vegetable khichdi with dahi, seasonal guava & papaya.',
      caution: 'Limit ultra-processed packaged snacks and sugary drinks that displace iron- and protein-rich meals.',
    },
  ];

  const nutrients = [
    {
      name: 'Energy & Carbohydrates',
      role: 'Fuels brain development, daily play, and healthy weight gain.',
      indianSources: 'Ragi, parboiled rice, whole wheat atta, poha, sweet potato, jaggery.',
    },
    {
      name: 'Protein',
      role: 'Builds muscles, tissues, enzymes, and supports linear height growth.',
      indianSources: 'Moong dal, toor dal, masoor dal, sattu, milk, curd, paneer, eggs.',
    },
    {
      name: 'Healthy Fats',
      role: 'Provides dense calories in small meal volumes and aids Vitamin A absorption.',
      indianSources: 'Cow ghee, mustard/groundnut oil, sesame seeds, powdered groundnuts, coconut.',
    },
    {
      name: 'Iron & Vitamin C Pairings',
      role: 'Supports healthy haemoglobin and oxygen transport; Vitamin C boosts plant iron uptake.',
      indianSources: 'Ragi, spinach, drumstick leaves, masoor dal paired with guava, papaya, or lemon.',
    },
    {
      name: 'Calcium & Vitamin A',
      role: 'Strengthens growing bones and teeth; Vitamin A protects vision and immunity.',
      indianSources: 'Ragi, milk, curd, sesame seeds, carrot, yellow pumpkin, ripe papaya, spinach.',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#E2E8F0] pb-10">
        <div className="lg:col-span-7 space-y-3 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#0284C7]">Nutrition Knowledge Base</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0F172A]">
            Understanding early childhood nutrition from 6 months to 6 years.
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
            The first 1,000 days and preschool years shape lifelong physical growth, immunity, and school readiness.
            Balanced Indian home-style diets combine staple grains, pulses, protective vegetables, fats, and seasonal
            fruits.
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="h-full min-h-[220px] rounded-xl overflow-hidden border border-[#E2E8F0]">
            <SafeImage
              src="/src/assets/images/education_food_groups_1796549053740.jpg"
              alt="Balanced Indian child nutrition food groups including dal, ragi, greens, fruit, milk, and egg"
              className="w-full h-full object-cover"
              fallbackTitle="Balanced Indian Food Groups"
            />
          </div>
        </div>
      </div>

      {/* Macronutrients & Micronutrients */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-[#0F172A]">Key Macronutrients & Micronutrients</h2>
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F0F9FF] border-b border-[#E2E8F0] text-[#0F172A]">
                  <th className="px-5 py-3.5 font-semibold">Nutrient</th>
                  <th className="px-5 py-3.5 font-semibold">Role in Child Growth</th>
                  <th className="px-5 py-3.5 font-semibold">Affordable Indian Food Sources</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {nutrients.map((n) => (
                  <tr key={n.name} className="hover:bg-[#F0F9FF]/50">
                    <td className="px-5 py-3.5 font-medium text-[#0F172A] whitespace-nowrap">{n.name}</td>
                    <td className="px-5 py-3.5 text-[#64748B]">{n.role}</td>
                    <td className="px-5 py-3.5 text-[#0F172A]">{n.indianSources}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Age-Appropriate Feeding Stages */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-[#0F172A]">Age-Appropriate Feeding Guidance</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {ageStages.map((a) => (
            <div key={a.stage} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                <h3 className="text-base font-bold text-[#0284C7]">{a.stage}</h3>
                <span className="text-xs text-[#64748B]">{a.frequency}</span>
              </div>
              <p className="text-sm text-[#0F172A]">
                <strong className="font-medium">Texture:</strong> {a.consistency}
              </p>
              <p className="text-sm text-[#64748B]">
                <strong className="font-medium text-[#0F172A]">Indian Meal Examples:</strong> {a.examples}
              </p>
              <p className="text-xs text-[#64748B] bg-[#F0F9FF] rounded-lg p-3">
                <strong className="text-[#0F172A]">Safety Note:</strong> {a.caution}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Common Growth Screening Terms */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-[#0F172A]">Common Growth Screening Indicators Explained</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <h3 className="text-base font-semibold text-[#0F172A]">Underweight (Low Weight-for-Age)</h3>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Reflects low body weight relative to the child’s age. Can indicate recent weight loss, inadequate calorie
              intake, or frequent infections.
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <h3 className="text-base font-semibold text-[#0F172A]">Stunting (Low Height-for-Age)</h3>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Reflects slower linear height growth over time, often linked to prolonged nutritional gaps, repeated
              illnesses, or poor sanitation.
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <h3 className="text-base font-semibold text-[#0F172A]">Wasting (Low Weight-for-Height)</h3>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Reflects acute thinness relative to height. Severe wasting flags (&lt; -3 SD) require prompt referral to a
              Primary Health Centre (PHC) or Nutrition Rehabilitation Centre.
            </p>
          </div>
        </div>
      </section>

      <ScreeningBanner />
    </div>
  );
}
