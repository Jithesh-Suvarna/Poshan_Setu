import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth } from '../../context/AuthContext';

const registerSchema = z
  .object({
    full_name: z.string().min(2, 'Enter your full name.'),
    email: z.string().email('Enter a valid email address.'),
    phone: z.string().min(10, 'Enter a 10-digit parent mobile number.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirm_password: z.string(),
    child_code: z.string().optional(),
    relationship_type: z.string().optional(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount, notify } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { relationship_type: 'Mother' },
  });

  const onSubmit = async (data: RegisterForm) => {
    setServerError('');
    try {
      const res = await registerAccount({
        full_name: data.full_name,
        email: data.email,
        phone: data.phone,
        password: data.password,
        child_code: data.child_code?.trim() || undefined,
        relationship_type: data.relationship_type || 'Parent / Guardian',
      });
      notify(
        res.linked_child_code
          ? `Account created and linked to ${res.linked_child_code}. Opening detailed child analysis.`
          : 'Parent account created. You can enter your worker-issued Child Key anytime in your dashboard.',
        'success'
      );
      if (res.linked_child_id) {
        navigate(`/app/children/${res.linked_child_id}`);
      } else {
        navigate('/app/dashboard');
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F0F9FF] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <BrandLogo />
          <h1 className="text-2xl font-bold text-[#0F172A] pt-2">Parent & Guardian Registration</h1>
          <p className="text-sm text-[#64748B]">
            Create a parent account to view your linked child’s growth records and Indian meal plans.
          </p>
        </div>

        {serverError && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-[#DC2626]" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Full Name</label>
              <input
                {...register('full_name')}
                className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                placeholder="Parent name"
              />
              {errors.full_name && <p className="text-xs text-[#DC2626] mt-1">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Registered Mobile</label>
              <input
                {...register('phone')}
                className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                placeholder="10-digit mobile"
              />
              {errors.phone && <p className="text-xs text-[#DC2626] mt-1">{errors.phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Email Address</label>
            <input
              type="email"
              {...register('email')}
              className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              placeholder="parent@example.com"
            />
            {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Password</label>
              <input
                type="password"
                {...register('password')}
                className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                placeholder="Min 8 characters"
              />
              {errors.password && <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Confirm Password</label>
              <input
                type="password"
                {...register('confirm_password')}
                className="w-full px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                placeholder="Re-enter password"
              />
              {errors.confirm_password && <p className="text-xs text-[#DC2626] mt-1">{errors.confirm_password.message}</p>}
            </div>
          </div>

          <div className="bg-[#F0F9FF] border border-[#E0F2FE] rounded-lg p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#0F172A]">
                Link Child Using Worker Key (Optional)
              </p>
              <p className="text-[11px] text-[#64748B]">
                Enter the Child Key given by your Anganwadi worker (e.g. AWC-2026-001) with your matching registered parent mobile number to view your child’s detailed analysis immediately.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Child Key (e.g. AWC-2026-001)</label>
                <input
                  {...register('child_code')}
                  className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  placeholder="AWC-2026-001"
                />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Relationship</label>
                <select
                  {...register('relationship_type')}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
                >
                  <option value="Mother">Mother</option>
                  <option value="Father">Father</option>
                  <option value="Guardian">Guardian</option>
                </select>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 rounded-lg transition-colors"
          >
            {isSubmitting ? 'Creating Account...' : 'Create Parent Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E2E8F0] text-sm text-center text-[#64748B]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#0284C7] hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
