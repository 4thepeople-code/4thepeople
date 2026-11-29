'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  useManagerLoginMutation,
  useManagerForgotPasswordMutation,
  useManagerResetPasswordMutation,
} from '@/lib/api/auth';
import type { AuthUser } from '@/types/auth';
import PublicLayout from '@/components/public/PublicLayout';
import BrandLogo from '@/components/landing/BrandLogo';
import { LBRCE_LOGO_URL } from '@/components/public/PublicNavbar';
import CollegeAuthRoleTabs from '@/components/college/CollegeAuthRoleTabs';
import {
  Building2,
  Mail,
  Lock,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
} from 'lucide-react';

export interface ManagerLoginClientProps {
  slug: string;
  initialReturnUrl?: string;
}

export function ManagerLoginClient({ slug, initialReturnUrl }: ManagerLoginClientProps) {
  const { user, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot password state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const collegeDisplay = slug ? slug.toUpperCase() : 'CAMPUS';
  const returnUrl =
    initialReturnUrl ||
    (typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
      ? `/college/${slug}/manager`
      : '/manager');

  // If already authenticated as College Admin, redirect to College Admin portal
  React.useEffect(() => {
    if (user && user.role === 'COLLEGE_ADMIN') {
      const adminUrl =
        typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
          ? `/college/${slug}/admin`
          : '/admin';
      window.location.href = adminUrl;
    }
  }, [user, slug]);

  const managerLoginMutation = useManagerLoginMutation(slug);
  const forgotPasswordMutation = useManagerForgotPasswordMutation();
  const resetPasswordMutation = useManagerResetPasswordMutation();

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your manager email.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    try {
      const response = await managerLoginMutation.mutateAsync({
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
        if (user.role === 'COLLEGE_ADMIN') {
          const adminUrl =
            typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
              ? `/college/${slug}/admin`
              : '/admin';
          window.location.href = adminUrl;
        } else {
          window.location.href = returnUrl;
        }
      } else {
        setErrorMsg('Login succeeded but user payload was missing.');
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { status?: number; data?: { message?: string } } };
      if (errObj.response?.status === 429) {
        setErrorMsg('Too many login attempts. Please wait a moment and try again.');
      } else {
        setErrorMsg(
          errObj.response?.data?.message || 'Invalid email or password for this college workspace.'
        );
      }
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email.trim()) {
      setErrorMsg('Please enter your registered manager email address.');
      return;
    }

    try {
      await forgotPasswordMutation.mutateAsync({ email: email.trim().toLowerCase() });
      setOtpSent(true);
      setSuccessMsg('A 6-digit reset code has been sent to your email.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to send reset code. Verify your email address.';
      setErrorMsg(msg);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMsg('Please enter the 6-digit reset code sent to your email.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }

    try {
      await resetPasswordMutation.mutateAsync({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        password: newPassword,
      });
      setSuccessMsg('Password updated successfully! Please log in with your new credentials.');
      setIsForgotPassword(false);
      setOtpSent(false);
      setPassword('');
      setOtp('');
      setNewPassword('');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Invalid or expired reset code. Please try again.';
      setErrorMsg(msg);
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
              <CollegeAuthRoleTabs slug={slug} activeRole="manager" returnUrl={initialReturnUrl} />
            </div>

            {/* Retro Badge & Heading */}
            <div className="text-center space-y-1.5 sm:space-y-2 pt-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
                <Building2 className="h-3.5 w-3.5" />
                <span>Club Manager Workspace</span>
              </div>

              <h1 className="font-campus text-3xl sm:text-4xl md:text-5xl uppercase leading-[0.95] tracking-wide text-[var(--text-primary)]">
                MANAGER <span className="text-[var(--accent-strong)]">SIGN IN.</span>
              </h1>

              <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                Manage club rosters, publish campus events, and oversee registrations at {collegeDisplay}.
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
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p>{successMsg}</p>
              </div>
            )}

            {!isForgotPassword ? (
              /* LOGIN FORM */
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    Manager Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="manager@college.ac.in"
                      required
                      autoComplete="email"
                      disabled={managerLoginMutation.isPending}
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(true);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      autoComplete="current-password"
                      disabled={managerLoginMutation.isPending}
                      className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-1 sm:pt-2">
                  <button
                    type="submit"
                    disabled={managerLoginMutation.isPending}
                    className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {managerLoginMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In as Manager</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : !otpSent ? (
              /* FORGOT PASSWORD: STEP 1 (REQUEST OTP) */
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-extrabold uppercase text-[var(--text-primary)]">
                    Reset Manager Password
                  </h2>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Enter your manager email address to receive a 6-digit verification code.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    Manager Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="reset-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="manager@college.ac.in"
                      required
                      autoComplete="email"
                      disabled={forgotPasswordMutation.isPending}
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className="flex-1 min-h-[44px] py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-[var(--text-primary)] font-bold text-xs uppercase tracking-wider shadow-brutal-xs hover:bg-[var(--surface-card)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotPasswordMutation.isPending}
                    className="flex-1 min-h-[44px] py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 cursor-pointer disabled:opacity-50"
                  >
                    {forgotPasswordMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Code</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              /* FORGOT PASSWORD: STEP 2 (VERIFY OTP & SET PASSWORD) */
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-extrabold uppercase text-[var(--text-primary)]">
                    Create New Password
                  </h2>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Enter the 6-digit code dispatched to <strong>{email}</strong> along with your new password.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="otp"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    6-Digit Verification Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="otp"
                      type="text"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      required
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-sm font-mono font-bold tracking-widest text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                      autoComplete="new-password"
                      disabled={resetPasswordMutation.isPending}
                      className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setErrorMsg('');
                    }}
                    className="flex-1 min-h-[44px] py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-[var(--text-primary)] font-bold text-xs uppercase tracking-wider shadow-brutal-xs hover:bg-[var(--surface-card)] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={resetPasswordMutation.isPending}
                    className="flex-1 min-h-[44px] py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 cursor-pointer disabled:opacity-50"
                  >
                    {resetPasswordMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <span>Update Password</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Footer Help Links */}
            <div className="pt-3 sm:pt-4 border-t-2 border-[var(--border-soft)] space-y-2 sm:space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">
                  Are you a student?
                </span>
                <Link
                  href={`/college/${slug}/login`}
                  className="inline-flex items-center gap-1 font-bold text-[var(--accent-strong)] hover:underline"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Go to Student Portal</span>
                </Link>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs pt-1">
                <span className="text-[var(--text-secondary)] font-medium">
                  Back to campus home:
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

export default ManagerLoginClient;
