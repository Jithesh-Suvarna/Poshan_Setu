import { Link } from 'react-router-dom';
import { ScreeningBanner } from '../../components/UiPrimitives';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-12">
      <div className="space-y-3 border-b border-[#E2E8F0] pb-8">
        <p className="text-xs font-medium text-[#0284C7]">About the Platform</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0F172A]">
          Supporting frontline Anganwadi workers with dependable local nutrition tools.
        </h1>
        <p className="text-base text-[#64748B] leading-relaxed max-w-3xl">
          The Smart Anganwadi Nutrition System is an academic and local-first software prototype designed for India’s
          Integrated Child Development Services (ICDS) ecosystem, serving children aged 6 months to 6 years.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2.5">
          <h2 className="text-lg font-semibold text-[#0F172A]">Project Mission</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Reduce manual paperwork at Anganwadi centres by bringing child enrollment, WHO growth screening, daily meal
            distribution, and low-cost Indian meal planning into one straightforward, offline-capable workspace.
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2.5">
          <h2 className="text-lg font-semibold text-[#0F172A]">Project Vision</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Every community centre should be able to spot early growth faltering accurately, respect regional food
            traditions and household budgets, and communicate clearly with parents without relying on expensive cloud
            subscriptions.
          </p>
        </div>
      </div>

      <div className="bg-[#F0F9FF] border border-[#E0F2FE] rounded-xl p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-semibold text-[#0F172A]">Core Objectives</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#0F172A]">
          <li className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <strong className="block font-semibold mb-1">01. Reliable Growth Screening</strong>
            <span className="text-[#64748B]">
              Calculate Weight-for-Age, Height-for-Age, and Weight-for-Height indicators using WHO LMS standards without
              guesswork.
            </span>
          </li>
          <li className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <strong className="block font-semibold mb-1">02. Transparent Food & Recipe Data</strong>
            <span className="text-[#64748B]">
              Retain dataset source citations and calculate recipe nutrients directly from ingredient quantities.
            </span>
          </li>
          <li className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <strong className="block font-semibold mb-1">03. Affordable Regional Meal Plans</strong>
            <span className="text-[#64748B]">
              Recommend Indian meals with ragi, pulses, seasonal greens, dairy, and eggs while excluding allergens.
            </span>
          </li>
          <li className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <strong className="block font-semibold mb-1">04. Privacy & Parent Partnership</strong>
            <span className="text-[#64748B]">
              Ensure parents view only their own linked children’s updates in plain, supportive language.
            </span>
          </li>
        </ul>
      </div>

      <ScreeningBanner />

      <div className="flex flex-wrap gap-3">
        <Link
          to="/recipes"
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors"
        >
          Explore Healthy Indian Recipes
        </Link>
        <Link
          to="/contact"
          className="px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg transition-colors"
        >
          Send Feedback
        </Link>
      </div>
    </div>
  );
}
