import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth } from '../../context/AuthContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, notify } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setServerError('');
    try {
      const user = await login(data.email, data.password);
      notify(`Welcome back, ${user.full_name}`, 'success');
      navigate('/app/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F0F9FF] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <BrandLogo />
          <h1 className="text-2xl font-bold text-[#0F172A] pt-2">Sign in to your account</h1>
          <p className="text-sm text-[#64748B]">
            Access the Administrator, Anganwadi Worker, or Parent portal.
          </p>
        </div>

        {serverError && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-[#DC2626]" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-[#0F172A] mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              placeholder="name@anganwadi.local"
            />
            {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-[#0F172A] mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register('password')}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              placeholder="Enter password"
            />
            {errors.password && <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 rounded-lg transition-colors"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E2E8F0] text-sm text-center text-[#64748B]">
          Parent or Guardian without an account?{' '}
          <Link to="/register" className="font-semibold text-[#0284C7] hover:underline">
            Register here
          </Link>
        </div>
      </div>
    </div>
  );
}
