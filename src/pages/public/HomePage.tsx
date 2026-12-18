import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, BookOpen, ChefHat, ClipboardCheck, ShieldCheck, Utensils } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { SafeImage, ScreeningBanner } from '../../components/UiPrimitives';

interface PublicOverview {
  centres_count: number;
  foods_count: number;
  recipes_count: number;
  sourced_national_stats: Array<{ label: string; value: string; source: string }>;
}

export function HomePage() {
  const [overview, setOverview] = useState<PublicOverview | null>(null);

  useEffect(() => {
    apiFetch<PublicOverview>('/api/public/overview')
      .then(setOverview)
      .catch(() => null);
  }, []);

  const stats = overview?.sourced_national_stats ?? [
    {
      label: 'Stunting (Children under 5)',
      value: '35.5%',
      source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare',
    },
    {
      label: 'Underweight (Children under 5)',
      value: '32.1%',
      source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare',
    },
    {
      label: 'Wasting (Children under 5)',
      value: '19.3%',
      source: 'NFHS-5 (2019–21), Ministry of Health & Family Welfare',
    },
    {
      label: 'Minimum Acceptable Diet (6–23m)',
      value: '11.3%',
      source: 'NFHS-5 (2019–21), IYCF Indicators',
    },
  ];

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="border-b border-[#E2E8F0] bg-[#F0F9FF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-[#0284C7] tracking-wide">
              Community Child Nutrition & Growth Screening · Ages 6 Months to 6 Years
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0F172A] leading-[1.12] text-balance">
              Practical nutrition monitoring and Indian meal planning for Anganwadi centres.
            </h1>
            <p className="text-base text-[#64748B] leading-relaxed max-w-xl">
              Smart Anganwadi Nutrition System helps Anganwadi workers track child height and weight against WHO
              Child Growth Standards, flag timely follow-ups, plan affordable regional Indian meals, and guide parents
              with clear nutrition education — running completely locally on SQLite.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Access Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/recipes"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Browse Indian Recipes</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-[#E2E8F0] bg-white">
              <SafeImage
                src="/src/assets/images/hero_anganwadi_care_1796549053873.jpg"
                alt="Anganwadi centre children sharing nutritious Indian meals in bright daylight"
                className="w-full h-full object-cover"
                fallbackTitle="Anganwadi Child Care & Nutrition"
              />
            </div>
          </div>
        </div>

        {/* Full-width Sourced Context Strip */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-10">
          <div className="bg-white border border-[#E2E8F0] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
            {stats.map((st) => (
              <div key={st.label} className="p-5">
                <p className="text-2xl font-bold text-[#0284C7] tabular-nums">{st.value}</p>
                <p className="text-sm font-medium text-[#0F172A] mt-1">{st.label}</p>
                <p className="text-xs text-[#64748B] mt-1">{st.source}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits & Core Modules */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-10">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Built for daily Anganwadi field workflows and family clarity
          </h2>
          <p className="text-sm sm:text-base text-[#64748B]">
            Every module connects real anthropometric measurements, transparent food composition tables, and local
            Indian recipes without cloud dependencies.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Activity,
              title: 'WHO Growth Standards Screening',
              body: 'Compute Weight-for-Age, Height-for-Age, Weight-for-Height, and BMI Z-scores using WHO 2006/2007 LMS references with automatic recumbent vs standing adjustments.',
            },
            {
              icon: ChefHat,
              title: 'Rule-Based Indian Meal Planner',
              body: 'Generate 5-meal daily plans featuring ragi, rice, moong dal, seasonal vegetables, curd, and eggs tailored to child age, allergies, regional taste, and INR budget.',
            },
            {
              icon: ClipboardCheck,
              title: 'Individual Nutrition Analysis',
              body: 'Combine measured growth history with recorded dietary intake to highlight potential gaps while clearly separating measured data from estimates.',
            },
            {
              icon: Utensils,
              title: 'Meal Distribution & Attendance',
              body: 'Track daily hot cooked meals and Take-Home Rations (THR) by child and centre, linked directly to monthly distribution reports.',
            },
            {
              icon: BookOpen,
              title: 'Parent Awareness & Education',
              body: 'Give parents private, jargon-free access to their linked child’s growth trajectory, shared meal plans, and safe complementary feeding guides.',
            },
            {
              icon: ShieldCheck,
              title: 'Offline SQLite & Dataset Import',
              body: 'Import CSV/Excel Indian food composition datasets with column validation and preview, and export or restore full local SQLite database backups.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-[#0F172A]">{feat.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{feat.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How the Platform Works */}
      <section className="border-y border-[#E2E8F0] bg-[#F0F9FF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">How the platform works</h2>
              <p className="text-sm text-[#64748B] mt-1">Four structured steps from child registration to parent follow-up.</p>
            </div>
            {overview && (
              <p className="text-xs text-[#64748B] tabular-nums">
                Active demo setup: {overview.centres_count} centres · {overview.foods_count} food items · {overview.recipes_count} recipes
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                num: '01.',
                title: 'Register Child & Centre',
                desc: 'Assign a unique Child ID, record parent contact, dietary preferences, and known food allergies.',
              },
              {
                num: '02.',
                title: 'Record Growth Measurements',
                desc: 'Log weight, length/height, and method; WHO Z-scores and follow-up alerts update automatically.',
              },
              {
                num: '03.',
                title: 'Plan Affordable Indian Meals',
                desc: 'Build daily meal plans using local ingredients, verify budgets, and adjust ingredients dynamically.',
              },
              {
                num: '04.',
                title: 'Engage Parents & Export Reports',
                desc: 'Share clear growth trends with parents and export PDF or Excel centre summaries offline.',
              },
            ].map((step) => (
              <div key={step.num} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2">
                <p className="text-sm font-bold text-[#0284C7] tabular-nums">{step.num}</p>
                <h3 className="text-base font-semibold text-[#0F172A]">{step.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          <ScreeningBanner />
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-2xl font-bold text-[#0F172A]">Ready to monitor child growth or explore Indian nutrition guides?</h2>
            <p className="text-sm text-[#64748B]">
              Sign in to access your role workspace (Administrator, Anganwadi Worker, or Parent) or read our public
              Indian recipes and parent feeding resources.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/nutrition-knowledge"
              className="px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg transition-colors"
            >
              Nutrition Knowledge
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors"
            >
              Sign In to Portal
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
