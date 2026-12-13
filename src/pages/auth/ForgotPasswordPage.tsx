import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { usePortal } from '@/context/PortalContext';

export const ForgotPasswordPage: React.FC = () => {
  const { session } = usePortal();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Never allow authenticated students onto Staff password reset view
  useEffect(() => {
    if (session.isAuthenticated && session.role === 'student') {
      navigate('/student/dashboard', { replace: true });
    }
  }, [navigate, session.isAuthenticated, session.role]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#eae6f0] bg-white p-8 shadow-sm">
        <BrandMark showTagline />
        <h1 className="mt-6 text-xl font-extrabold text-[#17131f]">
          Staff Password Reset Request
        </h1>
        <p className="mt-1 text-xs text-[#6f6878] leading-relaxed">
          For KORLANCE Admin and HR team members only. Super Admin can immediately reset any HR
          password under Settings → User Management.
        </p>

        {submitted ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Request Noted for {email}
            </div>
            <p className="text-xs leading-relaxed">
              Ask your KORLANCE Super Admin (`admin@korlance.in`) to open{' '}
              <strong>Settings → User Management</strong> and set a fresh password for your staff
              account.
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-bold text-[#514a59] mb-1">
                Staff Work Email ID
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hr@korlance.in"
                  className="w-full rounded-lg border border-[#ded5e9] bg-white py-2 pl-9 pr-3 text-sm text-[#17131f]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#671eb8]"
            >
              <ShieldCheck className="h-4 w-4" />
              Verify Recovery Process
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-[#eae6f0] pt-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7c3aed] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Staff Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
