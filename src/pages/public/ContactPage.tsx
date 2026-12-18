import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your full name.'),
  email: z.string().email('Please enter a valid email address.'),
  role_or_affiliation: z.string().optional(),
  subject: z.string().min(3, 'Please enter a short subject.'),
  message: z.string().min(10, 'Message must be at least 10 characters.'),
});

type ContactForm = z.infer<typeof contactSchema>;

export function ContactPage() {
  const { notify } = useAuth();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (data: ContactForm) => {
    try {
      await apiFetch('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setSubmitted(true);
      reset();
      notify('Your feedback has been saved locally.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit feedback.', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="space-y-2 border-b border-[#E2E8F0] pb-6">
        <p className="text-xs font-medium text-[#0284C7]">Contact & Feedback</p>
        <h1 className="text-3xl font-bold text-[#0F172A]">Share feedback or centre inquiries</h1>
        <p className="text-sm text-[#64748B]">
          Submissions are stored directly in the local SQLite database for review by the system administrator.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <div className="bg-[#F0F9FF] border border-[#E0F2FE] rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Local Prototype Support</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Use this form to report recipe suggestions, local food composition updates, or parent usability feedback.
            </p>
            <div className="pt-2 border-t border-[#E0F2FE] text-xs text-[#64748B] space-y-1">
              <p><strong className="text-[#0F172A]">Scope:</strong> Academic & Local Prototype</p>
              <p><strong className="text-[#0F172A]">Storage:</strong> Local SQLite (Offline)</p>
              <p><strong className="text-[#0F172A]">Emergency Note:</strong> For urgent child health concerns, visit the nearest PHC or Anganwadi medical officer immediately.</p>
            </div>
          </div>
        </div>

        <div className="md:col-span-7">
          {submitted ? (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#0284C7] mx-auto" />
              <h3 className="text-lg font-semibold text-[#0F172A]">Feedback Recorded</h3>
              <p className="text-sm text-[#64748B]">
                Thank you for sharing your message. It is now visible inside the Administrator feedback log.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-4 py-2 text-sm font-medium text-[#0284C7] border border-[#E0F2FE] bg-[#F0F9FF] rounded-lg"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1">Full Name</label>
                <input
                  {...register('name')}
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  placeholder="Enter your name"
                />
                {errors.name && <p className="text-xs text-[#DC2626] mt-1">{errors.name.message}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1">Email</label>
                  <input
                    {...register('email')}
                    type="email"
                    className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                    placeholder="you@example.com"
                  />
                  {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1">Role / Centre (Optional)</label>
                  <input
                    {...register('role_or_affiliation')}
                    className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                    placeholder="Parent, Worker, Researcher"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1">Subject</label>
                <input
                  {...register('subject')}
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  placeholder="Topic of feedback"
                />
                {errors.subject && <p className="text-xs text-[#DC2626] mt-1">{errors.subject.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1">Message</label>
                <textarea
                  {...register('message')}
                  rows={4}
                  className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  placeholder="Write your comments or suggestions..."
                />
                {errors.message && <p className="text-xs text-[#DC2626] mt-1">{errors.message.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 rounded-lg transition-colors"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
