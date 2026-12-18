import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ScreeningBanner } from '../../components/UiPrimitives';

const FAQS = [
  {
    q: 'Why does the Anganwadi worker measure both height and weight every month?',
    a: 'Tracking both measurements over time shows whether a child is gaining weight steadily and growing in height. A single check cannot show the growth trend, while monthly checks help spot early slowdowns.',
  },
  {
    q: 'If my child’s growth check shows a follow-up alert, is it a medical diagnosis?',
    a: 'No. Anganwadi growth charts are screening tools based on WHO Child Growth Standards. A flag simply means your child should be checked by a qualified doctor or ANM at the Primary Health Centre for proper advice.',
  },
  {
    q: 'Can I give honey or cow’s milk to a baby under 1 year old?',
    a: 'Honey should strictly not be given to infants under 12 months due to infant botulism risk. Plain animal milk as a main drink is also generally avoided before 12 months, though small amounts in cooked porridge or curd after 8 months can follow worker guidance.',
  },
  {
    q: 'How can we make simple rice or ragi porridge more nutritious on a small budget?',
    a: 'Add 1 spoon of cooked yellow moong dal or roasted sattu for protein, 1/2 teaspoon of ghee or groundnut oil for energy, and mashed seasonal fruit or cooked greens like palak or pumpkin.',
  },
  {
    q: 'What should I do if my child refuses solid foods?',
    a: 'Practice responsive feeding: sit patiently with the child, avoid forcing, offer small freshly warmed portions 4–5 times a day, and avoid packaged biscuits or sugary drinks before meals.',
  },
];

export function ParentAwarenessPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-12">
      <div className="space-y-3 border-b border-[#E2E8F0] pb-8">
        <p className="text-xs font-medium text-[#0284C7]">Parent Awareness & Hygiene Guide</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0F172A]">
          Safe feeding, hygiene, and everyday habits for growing children.
        </h1>
        <p className="text-sm sm:text-base text-[#64748B] max-w-3xl">
          Practical, easy-to-follow guidance for families preparing daily complementary foods and preschool tiffins at
          home.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Food & Hand Hygiene</h2>
          <ul className="space-y-2 text-sm text-[#64748B] list-disc list-inside">
            <li>Wash hands with soap and clean water before preparing food and before feeding the child.</li>
            <li>Wash the child’s hands before every meal and snack.</li>
            <li>Use clean, covered utensils and serve boiled or safe filtered drinking water.</li>
          </ul>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Safe Food Preparation</h2>
          <ul className="space-y-2 text-sm text-[#64748B] list-disc list-inside">
            <li>Cook dals, grains, and vegetables thoroughly until soft and easy to swallow.</li>
            <li>Keep cooked child food covered and serve within 2 hours; reheat thoroughly if stored.</li>
            <li>Wash leafy greens and fruits thoroughly in clean running water before peeling or chopping.</li>
          </ul>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Responsive Feeding Practices</h2>
          <ul className="space-y-2 text-sm text-[#64748B] list-disc list-inside">
            <li>Feed slowly and calmly; encourage the child without scolding or distractions.</li>
            <li>Serve in the child’s own small bowl so parents can see how much was eaten.</li>
            <li>Offer extra small meals during and for two weeks after recovery from fever or diarrhoea.</li>
          </ul>
        </div>
      </div>

      {/* FAQs */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
        <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F0F9FF]/60 transition-colors"
                >
                  <span className="text-sm font-semibold text-[#0F172A]">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-[#0284C7]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#64748B] leading-relaxed">{faq.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <ScreeningBanner />
    </div>
  );
}
