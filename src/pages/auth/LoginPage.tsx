import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { BrandMark } from '@/components/shared/BrandMark';
import { usePortal } from '@/context/PortalContext';
import { ApiError } from '@/services/apiClient';

const loginSchema = z.object({
  email: z.string().email('Enter your valid KORLANCE work email ID'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { session, loginWithCredentials } = usePortal();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // Redirect already-authenticated sessions away from /login
  useEffect(() => {
    if (!session.isAuthenticated) return;
    if (session.role === 'student') {
      navigate('/student/dashboard', { replace: true });
    } else if (session.role === 'hr') {
      navigate('/hr/dashboard', { replace: true });
    } else {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [navigate, session.isAuthenticated, session.role]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError('');
    try {
      const user = await loginWithCredentials(values.email, values.password);
      navigate(user.role === 'hr' ? '/hr/dashboard' : '/admin/dashboard', { replace: true });
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Unable to authenticate with KORLANCE backend server.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9fc] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="bg-[#130a24] text-white p-8 sm:p-12 lg:w-[44%] flex flex-col justify-between">
        <div>
          <BrandMark dark showTagline />
          <div className="mt-12 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7c3aed]/50 bg-[#7c3aed]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#c4b5fd]">
              <ShieldCheck className="h-3.5 w-3.5" />
              KORLANCE Staff Authentication
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight leading-tight">
              Assessment &amp; Recruitment Command Portal
            </h1>
            <p className="mt-3 text-sm text-white/75 leading-relaxed">
              Authorized Sign-In for KORLANCE Super Administrators and HR Coordinators to manage
              19 domain tracks, bulk student intake, confidential Round 1 evaluations, SMTP
              dispatch, and live Round 2 video interviews.
            </p>
            <div className="mt-8 space-y-3 text-xs text-white/80">
              {[
                'Role-scoped JWT authentication backed by SQLite database & scrypt hashing',
                'HR multi-sender company SMTP mail vault with encrypted passkey storage',
                'Confidential Round 1 evaluation scores (QnA + Compiler + Behaviour)',
                'Live WebRTC Round 2 interview room & anti-cheat monitoring',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="pt-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
          <span>
            {BRAND.name} · {BRAND.email}
          </span>
          <span>{BRAND.tagline}</span>
        </div>
      </div>

      {/* Right Pure Staff Sign-In Panel (Zero Student Login / Zero Role Switcher) */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#17131f]">
              Admin &amp; HR Sign In
            </h2>
            <p className="mt-1 text-sm text-[#6f6878]">
              Enter your KORLANCE staff Email ID and Password to access the operations portal.
            </p>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="rounded-2xl border border-[#eae6f0] bg-white p-6 sm:p-7 space-y-5 shadow-xs"
          >
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="block text-xs font-bold text-[#514a59] mb-1.5">
                Staff Work Email ID
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@korlance.in or hr@korlance.in"
                  {...register('email')}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white py-2.5 pl-9 pr-3 text-sm text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-bold text-[#514a59]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#7c3aed] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  {...register('password')}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white py-2.5 pl-9 pr-10 text-sm text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6f6878] hover:text-[#17131f]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#671eb8] transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Verifying Credentials...' : 'Sign In to KORLANCE'}
            </button>
          </form>

          <p className="text-[11px] text-[#81798a] text-center">
            KORLANCE Internal Access · Candidates access tests and interviews strictly through
            personalized HR invitation links.
          </p>
        </div>
      </div>
    </div>
  );
};
