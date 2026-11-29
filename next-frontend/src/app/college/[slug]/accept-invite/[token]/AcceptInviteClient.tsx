'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useValidateInviteQuery, useAcceptInviteMutation } from '@/lib/api/admin';
import PublicLayout from '@/components/public/PublicLayout';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  User as UserIcon,
  Mail,
  ArrowRight,
  ShieldCheck,
  Building2,
  Loader2,
  KeyRound,
  XCircle,
} from 'lucide-react';

export interface AcceptInviteClientProps {
  slug: string;
  token: string;
}

export function AcceptInviteClient({ slug, token }: AcceptInviteClientProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [acceptedSuccess, setAcceptedSuccess] = useState(false);

  const { data: validationData, isLoading: validating, error: validateErr } = useValidateInviteQuery(
    slug,
    token
  );
  const acceptMutation = useAcceptInviteMutation(slug);

  const isValid = validationData?.valid === true;
  const invitedUser = validationData?.user;

  const isCollegeAdmin = invitedUser?.isCollegeAdmin || invitedUser?.role === 'COLLEGE_ADMIN';
  const collegeDisplay = slug ? slug.toUpperCase() : 'CAMPUS';

  const hasMinLength = password.length >= 6;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  // Specific login paths based on role
  const loginHref = isCollegeAdmin
    ? typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
      ? `/college/${slug}/login/admin`
      : '/login/admin'
    : typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
    ? `/college/${slug}/login/manager`
    : '/login/manager';

  const roleBadgeText = isCollegeAdmin
    ? 'College Administrator Activation'
    : 'Club Manager Activation';

  const roleTitlePrefix = isCollegeAdmin ? 'COLLEGE ADMIN' : 'CLUB MANAGER';

  const roleSubtitle = isCollegeAdmin
    ? `Set up your administrative credentials to manage campus governance, departments, student rosters, and clubs for ${collegeDisplay}.`
    : `Set up your manager credentials to coordinate events and manage student organizations for ${collegeDisplay}.`;

  const RoleIcon = isCollegeAdmin ? ShieldCheck : Building2;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!hasMinLength) {
      setSubmitError('Password must be at least 6 characters long.');
      return;
    }

    if (!passwordsMatch) {
      setSubmitError('Passwords do not match.');
      return;
    }

    try {
      await acceptMutation.mutateAsync({ token, password });
      setAcceptedSuccess(true);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } } };
      setSubmitError(
        errObj.response?.data?.message || 'Failed to accept invitation. The link may have expired or is invalid.'
      );
    }
  };

  return (
    <PublicLayout collegeSlug={slug} collegeName={collegeDisplay} hideFooter={true}>
      <div className="college-scope min-h-[calc(100vh-140px)] bg-[var(--surface-page)] text-[var(--text-primary)] flex items-center justify-center py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg space-y-4 sm:space-y-6">
          {/* Top Heading & Badge */}
          <div className="flex flex-col items-center justify-center gap-2.5 sm:gap-3 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
              <RoleIcon className="h-3.5 w-3.5" />
              <span>{roleBadgeText}</span>
            </div>

            <h1 className="font-campus text-3xl sm:text-4xl md:text-5xl uppercase leading-[0.95] tracking-wide text-[var(--text-primary)]">
              {roleTitlePrefix} <span className="text-[var(--accent-strong)]">ACCOUNT SETUP.</span>
            </h1>

            <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] max-w-md mx-auto">
              {roleSubtitle}
            </p>
          </div>

          {/* Main Card Container */}
          <div className="p-4 sm:p-8 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] shadow-brutal-md space-y-5 sm:space-y-6">
            {/* Validating State */}
            {validating && (
              <div className="py-12 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-[var(--accent-strong)] animate-spin" />
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Validating invitation credentials...
                </p>
              </div>
            )}

            {/* Invalid or Expired Token State */}
            {!validating && !isValid && (
              <div className="space-y-4 text-center py-3">
                <div className="w-12 h-12 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto shadow-brutal-xs">
                  <XCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-campus text-xl sm:text-2xl uppercase tracking-wide text-[var(--text-primary)]">
                    Invalid or Expired Link
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed max-w-sm mx-auto">
                    {(validateErr as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                      'This invitation link is invalid, has expired, or has already been used to activate an account.'}
                  </p>
                </div>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  <Link
                    href={loginHref}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] font-bold text-xs uppercase tracking-wider shadow-brutal-xs hover:opacity-95 transition-all"
                  >
                    <span>Go to {isCollegeAdmin ? 'Admin' : 'Manager'} Login</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {/* Success State */}
            {!validating && acceptedSuccess && (
              <div className="space-y-4 text-center py-3">
                <div className="w-12 h-12 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-brutal-xs">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-campus text-xl sm:text-2xl uppercase tracking-wide text-[var(--text-primary)]">
                    Account Activated Successfully!
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed max-w-sm mx-auto">
                    {isCollegeAdmin
                      ? 'Your administrator password has been configured and your college administrator account is now active.'
                      : 'Your manager password has been configured and your club manager account is now active.'}
                  </p>
                </div>
                <div className="pt-2">
                  <Link
                    href={loginHref}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] font-bold text-xs sm:text-sm uppercase tracking-wider shadow-brutal-sm hover:opacity-95 transition-all"
                  >
                    <span>Proceed to {isCollegeAdmin ? 'Admin' : 'Manager'} Login</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            )}

            {/* Form State */}
            {!validating && isValid && !acceptedSuccess && (
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                {/* Invited Account Details Card */}
                {invitedUser && (
                  <div className="p-3.5 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] space-y-1.5 shadow-brutal-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserIcon className="w-4 h-4 text-[var(--accent-strong)] shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                          {invitedUser.name}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--accent-strong)] shrink-0">
                        {isCollegeAdmin ? 'College Admin' : 'Club Manager'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] font-medium">
                      <Mail className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">{invitedUser.email}</span>
                    </div>

                    {invitedUser.clubs && invitedUser.clubs.length > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] mt-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Assigned Clubs:
                        </span>
                        {invitedUser.clubs.map((c) => (
                          <span
                            key={c.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--text-primary)]"
                          >
                            <Building2 className="w-2.5 h-2.5 text-[var(--accent-strong)]" />
                            <span>{c.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Error Banner */}
                {submitError && (
                  <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <p>{submitError}</p>
                  </div>
                )}

                {/* Password Fields */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="create-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    Create Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="create-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={acceptMutation.isPending}
                      className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={acceptMutation.isPending}
                      className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Submit Action */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={acceptMutation.isPending || !hasMinLength || !passwordsMatch}
                    className="w-full py-2.5 sm:py-3 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] hover:opacity-95 font-bold uppercase tracking-wider text-xs sm:text-sm shadow-brutal-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {acceptMutation.isPending ? (
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Activate {isCollegeAdmin ? 'Admin' : 'Manager'} Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default AcceptInviteClient;
