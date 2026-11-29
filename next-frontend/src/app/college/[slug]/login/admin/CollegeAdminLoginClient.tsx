'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useCollegeAdminLoginMutation } from '@/lib/api/auth';
import type { AuthUser } from '@/types/auth';
import PublicLayout from '@/components/public/PublicLayout';
import BrandLogo from '@/components/landing/BrandLogo';
import { LBRCE_LOGO_URL } from '@/components/public/PublicNavbar';
import CollegeAuthRoleTabs from '@/components/college/CollegeAuthRoleTabs';
import {
  ShieldCheck,
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Building2,
} from 'lucide-react';

export interface CollegeAdminLoginClientProps {
  slug: string;
  initialReturnUrl?: string;
}

export function CollegeAdminLoginClient({ slug, initialReturnUrl }: CollegeAdminLoginClientProps) {
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const collegeDisplay = slug ? slug.toUpperCase() : 'CAMPUS';
  const returnUrl =
    initialReturnUrl ||
    (typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
      ? `/college/${slug}/admin`
      : '/admin');

  const adminLoginMutation = useCollegeAdminLoginMutation(slug);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your administrator email.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    try {
      const response = await adminLoginMutation.mutateAsync({
        email: trimmedEmail,
        password,
      });

      const resPayload = response as unknown as {
        user?: AuthUser;
        token?: string;
        data?: { user?: AuthUser; token?: string };
      };
      const user = resPayload.user || resPayload.data?.user;
      const token = resPayload.token || resPayload.data?.token;

      if (user) {
        login(user, token);
        window.location.href = returnUrl;
      } else {
        setErrorMsg('Login succeeded but user payload was missing.');
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { status?: number; data?: { message?: string } } };
      if (errObj.response?.status === 429) {
        setErrorMsg('Too many login attempts. Please wait a moment and try again.');
      } else {
        setErrorMsg(
          errObj.response?.data?.message ||
          'Invalid administrator email or password for this college.'
        );
      }
    }
  };

  return (
    <PublicLayout collegeSlug={slug} collegeName={collegeDisplay}>
      <div className="college-scope min-h-[calc(100vh-140px)] bg-[var(--surface-page)] text-[var(--text-primary)] flex items-center justify-center py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg space-y-4 sm:space-y-6">
          {/* Top Brand Pill Header */}
          <div className="flex flex-col items-center justify-center gap-2.5 sm:gap-3">
            <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-2 shadow-brutal-xs">
              <BrandLogo size="md" variant="dark" />
              <span className="h-9 w-px bg-[var(--border-strong)] opacity-70" />
              <div className="flex flex-col items-center justify-center shrink-0">
                <img
                  src={LBRCE_LOGO_URL}
                  alt={`${collegeDisplay} Logo`}
                  className="h-10 w-10 rounded-full object-contain bg-white border border-[var(--border-strong)] p-0.5 shadow-xs"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
                <span className="font-display text-[10px] font-black uppercase tracking-wider text-[var(--accent-strong)] mt-0.5 text-center leading-none">
                  {collegeDisplay}
                </span>
              </div>
            </div>

            {/* Role Switcher Navigation (Student / Manager / College Admin) */}
            <div className="w-full">
              <CollegeAuthRoleTabs slug={slug} activeRole="admin" returnUrl={initialReturnUrl} />
            </div>

            {/* Retro Badge & Heading */}
            <div className="text-center space-y-1.5 sm:space-y-2 pt-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>College Governance Portal</span>
              </div>

              <h1 className="font-campus text-3xl sm:text-4xl md:text-5xl uppercase leading-[0.95] tracking-wide text-[var(--text-primary)]">
                COLLEGE ADMIN <span className="text-[var(--accent-strong)]">SIGN IN.</span>
              </h1>

              <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                Institutional governance, student rosters, and club management for {collegeDisplay}.
              </p>
            </div>
          </div>

          {/* Main Card Container */}
          <div className="p-4 sm:p-8 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] shadow-brutal-md space-y-5 sm:space-y-6">
            {/* Feedback Notifications */}
            {errorMsg && (
              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <p>{successMsg}</p>
              </div>
            )}

            {/* Admin Login Form */}
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                >
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                  <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@college.ac.in"
                    required
                    autoComplete="email"
                    disabled={adminLoginMutation.isPending}
                    className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    required
                    autoComplete="current-password"
                    disabled={adminLoginMutation.isPending}
                    className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-1 sm:pt-2">
                <button
                  type="submit"
                  disabled={adminLoginMutation.isPending}
                  className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                >
                  {adminLoginMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In as College Admin</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Other Portals / Quick Navigation */}
            <div className="pt-3 sm:pt-4 border-t-2 border-[var(--border-soft)] space-y-2 sm:space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <Link
                  href={`/college/${slug}/login`}
                  className="flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-[var(--text-primary)] hover:bg-[var(--surface-card)] text-[11px] sm:text-xs font-bold uppercase tracking-wider shadow-brutal-xs transition-transform hover:-translate-y-0.5 min-h-[40px]"
                >
                  <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--accent-strong)]" />
                  <span>Student Portal</span>
                </Link>

                <Link
                  href={`/college/${slug}/login/manager`}
                  className="flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-[var(--text-primary)] hover:bg-[var(--surface-card)] text-[11px] sm:text-xs font-bold uppercase tracking-wider shadow-brutal-xs transition-transform hover:-translate-y-0.5 min-h-[40px]"
                >
                  <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--accent-strong)]" />
                  <span>Manager Portal</span>
                </Link>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs pt-1">
                <span className="text-[var(--text-secondary)] font-medium">
                  Need to view public events?
                </span>
                <Link
                  href={`/college/${slug}`}
                  className="font-bold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1"
                >
                  <span>Campus Directory</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default CollegeAdminLoginClient;
