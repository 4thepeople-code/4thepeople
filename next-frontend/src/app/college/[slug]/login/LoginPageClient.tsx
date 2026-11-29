'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AuthUser } from '@/types/auth';
import { useAuth } from '@/context/AuthContext';
import { useStudentLoginMutation } from '@/lib/api/auth';
import { requestExternalOtp, verifyExternalOtp } from '@/lib/api/events';
import {
  setStoredExternalToken,
  setStoredExternalUser,
  getStoredExternalUser,
} from '@/lib/auth/tokenStorage';
import PublicLayout from '@/components/public/PublicLayout';
import BrandLogo from '@/components/landing/BrandLogo';
import { LBRCE_LOGO_URL } from '@/components/public/PublicNavbar';
import CollegeAuthRoleTabs from '@/components/college/CollegeAuthRoleTabs';
import {
  GraduationCap,
  Globe,
  User,
  Lock,
  Mail,
  Phone,
  BookOpen,
  Building2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Loader2,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
  Shield,
} from 'lucide-react';

export interface LoginPageClientProps {
  slug: string;
  initialReturnUrl?: string;
  activated?: boolean;
  initialRollNumber?: string;
  initialType?: 'registered' | 'external';
}

type AuthMode = 'COLLEGE' | 'EXTERNAL';
type ExternalTab = 'SIGN_IN' | 'CREATE_ACCOUNT';
type ExternalStep = 'DETAILS' | 'OTP';

export function LoginPageClient({
  slug,
  initialReturnUrl,
  activated = false,
  initialRollNumber = '',
  initialType = 'registered',
}: LoginPageClientProps) {
  const router = useRouter();
  const { user: currentUser, login } = useAuth();

  // If college admin is already logged in, redirect them to admin workspace
  useEffect(() => {
    if (currentUser?.role === 'COLLEGE_ADMIN') {
      router.replace(`/college/${slug}/admin`);
    }
  }, [currentUser, router, slug]);

  const collegeDisplay = slug.toUpperCase();
  const returnUrl = initialReturnUrl || `/college/${slug}/student`;
  const eventIdMatch = returnUrl.match(
    /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/
  );
  const inferredEventId = eventIdMatch ? eventIdMatch[0] : null;

  const [authMode, setAuthMode] = useState<AuthMode>(
    initialType === 'external' ? 'EXTERNAL' : 'COLLEGE'
  );
  const [externalTab, setExternalTab] = useState<ExternalTab>('SIGN_IN');
  const [externalStep, setExternalStep] = useState<ExternalStep>('DETAILS');

  // Registered College form state
  const [identifier, setIdentifier] = useState(initialRollNumber);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // External participant state (prefilled from stored external profile if available)
  const existingExternal = getStoredExternalUser();
  const [extSignInEmail, setExtSignInEmail] = useState(existingExternal?.email || '');

  // External Create Account state
  const [extFullName, setExtFullName] = useState(existingExternal?.name || '');
  const [extCreateEmail, setExtCreateEmail] = useState(existingExternal?.email || '');
  const [extRollNumber, setExtRollNumber] = useState(existingExternal?.rollNumber || '');
  const [extDepartment, setExtDepartment] = useState(existingExternal?.department || '');
  const [extGender, setExtGender] = useState(existingExternal?.gender || '');
  const [extYearOfStudy, setExtYearOfStudy] = useState(existingExternal?.yearOfStudy || '');
  const [extInstitution, setExtInstitution] = useState(
    existingExternal?.institutionName || existingExternal?.collegeName || ''
  );
  const [extPhone, setExtPhone] = useState(existingExternal?.phone || '');

  // OTP verification state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [cooldown, setCooldown] = useState(0);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  const [externalError, setExternalError] = useState<string | null>(null);
  const [externalInfo, setExternalInfo] = useState<string | null>(null);

  const studentLoginMutation = useStudentLoginMutation(slug);

  const activeExternalEmail = (
    externalTab === 'SIGN_IN' ? extSignInEmail : extCreateEmail
  )
    .trim()
    .toLowerCase();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (authMode === 'EXTERNAL' && externalStep === 'OTP') {
      const t = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 80);
      return () => clearTimeout(t);
    }
  }, [authMode, externalStep]);

  const switchAuthMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setErrorMsg(null);
    setExternalError(null);
    setExternalInfo(null);
  };

  const switchExternalTab = (tab: ExternalTab) => {
    setExternalTab(tab);
    setExternalStep('DETAILS');
    setOtpDigits(['', '', '', '', '', '']);
    setExternalError(null);
    setExternalInfo(null);
    if (tab === 'CREATE_ACCOUNT' && extSignInEmail) {
      setExtCreateEmail(extSignInEmail);
    } else if (tab === 'SIGN_IN' && extCreateEmail) {
      setExtSignInEmail(extCreateEmail);
    }
  };

  const handleRequestExternalOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRequestingOtp) return;
    setExternalError(null);
    setExternalInfo(null);

    const trimmedEmail = activeExternalEmail;
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setExternalError('Please enter a valid email address.');
      return;
    }

    if (externalTab === 'CREATE_ACCOUNT') {
      if (
        !extFullName.trim() ||
        !extRollNumber.trim() ||
        !extDepartment.trim() ||
        !extGender ||
        !extYearOfStudy ||
        !extInstitution.trim() ||
        !extPhone.trim()
      ) {
        setExternalError('Please fill in all required fields.');
        return;
      }
      if (extFullName.trim().length < 2) {
        setExternalError('Please enter your full name (minimum 2 characters).');
        return;
      }
    }

    try {
      setIsRequestingOtp(true);
      await requestExternalOtp(inferredEventId, trimmedEmail, externalTab);
      setExternalInfo(`A 6-digit access code has been dispatched to ${trimmedEmail}.`);
      setCooldown(60);
      setOtpDigits(['', '', '', '', '', '']);
      setExternalStep('OTP');
    } catch (err: unknown) {
      const msg =
        (err as { message?: string })?.message ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to send verification code. Please try again.';
      setExternalError(msg);
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleOtpDigitChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const nextDigits = [...otpDigits];
    nextDigits[index] = digit;
    setOtpDigits(nextDigits);
    setExternalError(null);

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const nextDigits = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      nextDigits[i] = pasted[i];
    }
    setOtpDigits(nextDigits);
    setExternalError(null);
    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyExternalOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isVerifyingOtp) return;
    setExternalError(null);

    const fullCode = otpDigits.join('');
    if (fullCode.length !== 6) {
      setExternalError('Please enter the full 6-digit verification code.');
      return;
    }

    try {
      setIsVerifyingOtp(true);
      const trimmedEmail = activeExternalEmail;
      const profileData =
        externalTab === 'CREATE_ACCOUNT'
          ? {
              name: extFullName.trim(),
              phone: extPhone.trim() || undefined,
              institutionName: extInstitution.trim() || undefined,
              collegeName: extInstitution.trim() || undefined,
              rollNumber: extRollNumber.trim() || undefined,
              department: extDepartment.trim() || undefined,
              gender: extGender.trim() || undefined,
              yearOfStudy: extYearOfStudy.trim() || undefined,
            }
          : undefined;

      const res = await verifyExternalOtp(
        trimmedEmail,
        fullCode,
        inferredEventId || undefined,
        profileData,
        externalTab
      );
      const token =
        res?.token || (res as unknown as { data?: { token?: string } })?.data?.token;

      if (token) {
        setStoredExternalToken(token);
        const resolvedUser = (res?.user ||
          (res as unknown as { data?: { user?: Record<string, unknown> } })?.data?.user ||
          {}) as Record<string, unknown>;

        const externalProfile = {
          name:
            (resolvedUser.name as string) ||
            extFullName.trim() ||
            trimmedEmail.split('@')[0],
          email: trimmedEmail,
          phone: (resolvedUser.phone as string) || extPhone.trim() || undefined,
          institutionName:
            (resolvedUser.institutionName as string) ||
            (resolvedUser.collegeName as string) ||
            extInstitution.trim() ||
            undefined,
          collegeName:
            (resolvedUser.collegeName as string) ||
            (resolvedUser.institutionName as string) ||
            extInstitution.trim() ||
            undefined,
          rollNumber:
            (resolvedUser.rollNumber as string) || extRollNumber.trim() || undefined,
          department:
            (resolvedUser.department as string) || extDepartment.trim() || undefined,
          gender: (resolvedUser.gender as string) || extGender.trim() || undefined,
          yearOfStudy:
            (resolvedUser.yearOfStudy as string) || extYearOfStudy.trim() || undefined,
        };
        setStoredExternalUser(externalProfile);

        const participantId =
          (typeof resolvedUser.id === 'string' && resolvedUser.id) ||
          `ext_${trimmedEmail}`;

        login(
          {
            ...externalProfile,
            id: participantId,
            userId: participantId,
            name: externalProfile.name,
            email: trimmedEmail,
            role: 'EXTERNAL',
            collegeId: slug,
          },
          token
        );

        router.push(returnUrl);
      } else {
        setExternalError('Verification succeeded but security token was not received.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { message?: string })?.message ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Invalid or expired verification code.';
      setExternalError(msg);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your Roll Number or Email.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    const isEmail = trimmed.includes('@');
    const payload = isEmail
      ? { email: trimmed.toLowerCase(), password }
      : { rollNumber: trimmed.toUpperCase(), password };

    try {
      const response = await studentLoginMutation.mutateAsync(payload);
      const resPayload = response as unknown as {
        user?: AuthUser;
        token?: string;
        data?: { user?: AuthUser; token?: string };
      };
      const user = resPayload.user || resPayload.data?.user;
      const token = resPayload.token || resPayload.data?.token;

      if (user) {
        if (user.role === 'COLLEGE_ADMIN') {
          login(user, token);
          router.push(`/college/${slug}/admin`);
          return;
        }

        login(user, token);
        router.push(returnUrl);
      } else {
        setErrorMsg('Login succeeded but user payload was missing.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Invalid credentials or account not yet activated.');
      setErrorMsg(msg);
    }
  };

  return (
    <PublicLayout collegeSlug={slug} collegeName={collegeDisplay}>
      <div className="college-scope student-scope min-h-[calc(100vh-140px)] bg-[var(--surface-page)] text-[var(--text-primary)] flex items-center justify-center py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
        <div className="w-full max-w-xl space-y-4 sm:space-y-6">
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
              <CollegeAuthRoleTabs slug={slug} activeRole="student" returnUrl={initialReturnUrl} />
            </div>

            {/* Retro Badge & Heading */}
            <div className="text-center space-y-1.5 sm:space-y-2 pt-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Student &amp; Campus Portal</span>
              </div>

              <h1 className="font-campus text-3xl sm:text-4xl md:text-5xl uppercase leading-[0.95] tracking-wide text-[var(--text-primary)]">
                STUDENT <span className="text-[var(--accent-strong)]">SIGN IN.</span>
              </h1>

              <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                Access your {collegeDisplay} registrations, RSVPs, and campus events.
              </p>
            </div>
          </div>

          {/* Main Card Container */}
          <div className="p-4 sm:p-8 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] shadow-brutal-md space-y-5 sm:space-y-6">
            {/* Sub Mode Toggle: REGISTERED COLLEGE STUDENT vs EXTERNAL GUEST */}
            <div
              role="tablist"
              aria-label="Student sign-in mode"
              className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] shadow-brutal-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'COLLEGE'}
                onClick={() => switchAuthMode('COLLEGE')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all min-h-[40px] cursor-pointer ${
                  authMode === 'COLLEGE'
                    ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden">Student</span>
                <span className="hidden sm:inline">Registered Student</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'EXTERNAL'}
                onClick={() => switchAuthMode('EXTERNAL')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all min-h-[40px] cursor-pointer ${
                  authMode === 'EXTERNAL'
                    ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden">Guest</span>
                <span className="hidden sm:inline">External Guest</span>
              </button>
            </div>

            {authMode === 'COLLEGE' ? (
              /* TAB 1: REGISTERED COLLEGE STUDENT */
              <div className="space-y-4 sm:space-y-5">
                {/* Account Activated Feedback */}
                {activated && (
                  <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold uppercase">Account Activated!</p>
                      <p className="mt-0.5 font-medium">
                        Your password has been configured. Sign in below to access your student account.
                      </p>
                    </div>
                  </div>
                )}

                {/* Error Alert */}
                {errorMsg && (
                  <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-2">
                      <p>{errorMsg}</p>
                      {errorMsg.toLowerCase().includes('not yet activated') && (
                        <Link
                          href={`/college/${slug}/activate`}
                          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1.5 font-bold uppercase text-[11px] text-[var(--accent-strong)] shadow-brutal-xs hover:bg-[var(--surface-tile)]"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Activate Account Now</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      {errorMsg.toLowerCase().includes('admin') && (
                        <Link
                          href={`/college/${slug}/login/admin`}
                          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1.5 font-bold uppercase text-[11px] text-[var(--accent-strong)] shadow-brutal-xs hover:bg-[var(--surface-tile)]"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>Go to College Admin Portal</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Roll Number or Email */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="identifier"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Roll Number or Email
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="identifier"
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. 21A91A0501 or user@lbrce.ac.in"
                        className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="username"
                        disabled={studentLoginMutation.isPending}
                        required
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="password"
                        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                      >
                        Password
                      </label>
                      <Link
                        href={`/college/${slug}/activate`}
                        className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline"
                      >
                        First Time?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="current-password"
                        disabled={studentLoginMutation.isPending}
                        required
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

                  {/* Submit Button */}
                  <div className="pt-1 sm:pt-2">
                    <button
                      type="submit"
                      disabled={studentLoginMutation.isPending}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {studentLoginMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Signing In...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In as Student</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* Footer Help Links */}
                <div className="pt-3 sm:pt-4 border-t-2 border-[var(--border-soft)] space-y-2 sm:space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">
                      First time at {collegeDisplay}?
                    </span>
                    <Link
                      href={`/college/${slug}/activate`}
                      className="inline-flex items-center gap-1 font-bold text-[var(--accent-strong)] hover:underline"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Activate Student Account</span>
                    </Link>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs pt-1">
                    <span className="text-[var(--text-secondary)] font-medium">
                      Explore events without logging in:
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
            ) : (
              /* TAB 2: EXTERNAL GUEST PARTICIPANT */
              <div className="space-y-4 sm:space-y-5">
                {/* External Sub-Tabs: Sign In vs Create Account */}
                <div
                  role="tablist"
                  aria-label="External authentication options"
                  className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] shadow-brutal-xs"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={externalTab === 'SIGN_IN'}
                    onClick={() => switchExternalTab('SIGN_IN')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all min-h-[38px] cursor-pointer ${
                      externalTab === 'SIGN_IN'
                        ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span>Sign In</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={externalTab === 'CREATE_ACCOUNT'}
                    onClick={() => switchExternalTab('CREATE_ACCOUNT')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all min-h-[38px] cursor-pointer ${
                      externalTab === 'CREATE_ACCOUNT'
                        ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>Create Account</span>
                  </button>
                </div>

                {externalError && (
                  <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200 text-xs font-bold shadow-brutal-xs flex flex-col gap-2">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <p className="flex-1">{externalError}</p>
                    </div>
                    {externalError.toLowerCase().includes('create an account') && (
                      <button
                        type="button"
                        onClick={() => {
                          switchExternalTab('CREATE_ACCOUNT');
                          setExternalError(null);
                        }}
                        className="self-start text-[11px] font-black uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer pl-7 flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Switch to Create Account</span>
                      </button>
                    )}
                    {externalError.toLowerCase().includes('already exists') && (
                      <button
                        type="button"
                        onClick={() => {
                          switchExternalTab('SIGN_IN');
                          setExternalError(null);
                        }}
                        className="self-start text-[11px] font-black uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer pl-7 flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Switch to Sign In</span>
                      </button>
                    )}
                  </div>
                )}

                {externalInfo && (
                  <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <p>{externalInfo}</p>
                  </div>
                )}

                {externalStep === 'OTP' ? (
                  /* EXTERNAL STEP 2: OTP VERIFICATION */
                  <form onSubmit={handleVerifyExternalOtp} className="space-y-4 sm:space-y-5">
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <button
                        type="button"
                        onClick={() => {
                          setExternalStep('DETAILS');
                          setExternalError(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Change Email</span>
                      </button>
                      <span className="text-xs font-mono font-bold text-[var(--text-primary)] truncate">
                        {activeExternalEmail}
                      </span>
                    </div>

                    <div className="space-y-2 text-center">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                        Enter 6-Digit Verification Code
                      </label>
                      <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 pt-1">
                        {otpDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            onPaste={handleOtpPaste}
                            disabled={isVerifyingOtp}
                            className="w-9 h-11 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-[var(--text-primary)] shadow-brutal-xs transition-all focus:outline-hidden focus:border-[var(--accent-strong)]"
                            aria-label={`Digit ${idx + 1}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="text-center text-xs text-[var(--text-secondary)] font-medium">
                      {cooldown > 0 ? (
                        <span>Resend code in {cooldown}s</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRequestExternalOtp()}
                          disabled={isRequestingOtp}
                          className="font-bold text-[var(--accent-strong)] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          {isRequestingOtp ? 'Resending...' : 'Resend Verification Code'}
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isVerifyingOtp || otpDigits.join('').length !== 6}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isVerifyingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying Code...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4" />
                          <span>Verify &amp; Sign In</span>
                        </>
                      )}
                    </button>
                  </form>
                ) : externalTab === 'SIGN_IN' ? (
                  /* EXTERNAL STEP 1A: SIGN IN (EMAIL OTP) */
                  <form onSubmit={handleRequestExternalOtp} className="space-y-4">
                    <p className="text-xs font-medium text-[var(--text-secondary)] leading-relaxed">
                      Sign in using your registered external email. A one-time security code will be sent to your inbox.
                    </p>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="ext-signin-email"
                        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                      >
                        Email Address <span className="text-[var(--accent-strong)]">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                        <input
                          id="ext-signin-email"
                          type="email"
                          value={extSignInEmail}
                          onChange={(e) => setExtSignInEmail(e.target.value)}
                          placeholder="e.g. participant@gmail.com"
                          className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                          autoComplete="email"
                          disabled={isRequestingOtp}
                          required
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isRequestingOtp}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isRequestingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Code...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Login Code</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <p className="text-center text-xs text-[var(--text-secondary)] font-medium">
                      First time participant?{' '}
                      <button
                        type="button"
                        onClick={() => switchExternalTab('CREATE_ACCOUNT')}
                        className="font-bold text-[var(--accent-strong)] hover:underline cursor-pointer"
                      >
                        Create an external account
                      </button>
                    </p>
                  </form>
                ) : (
                  /* EXTERNAL STEP 1B: CREATE ACCOUNT */
                  <form onSubmit={handleRequestExternalOtp} className="space-y-4">
                    <p className="text-xs font-medium text-[var(--text-secondary)] leading-relaxed">
                      First-time external student? Complete your participant profile to register for campus fests and hackathons.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="ext-full-name"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Full Name <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                          <input
                            id="ext-full-name"
                            type="text"
                            value={extFullName}
                            onChange={(e) => setExtFullName(e.target.value)}
                            placeholder="e.g. Priya Sharma"
                            className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                            autoComplete="name"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ext-create-email"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Email Address <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                          <input
                            id="ext-create-email"
                            type="email"
                            value={extCreateEmail}
                            onChange={(e) => setExtCreateEmail(e.target.value)}
                            placeholder="e.g. priya@gmail.com"
                            className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                            autoComplete="email"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ext-roll-number"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Roll No. / ID <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <div className="relative">
                          <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                          <input
                            id="ext-roll-number"
                            type="text"
                            value={extRollNumber}
                            onChange={(e) => setExtRollNumber(e.target.value)}
                            placeholder="e.g. 21CS101"
                            className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ext-department"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Department <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <div className="relative">
                          <BookOpen className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                          <input
                            id="ext-department"
                            type="text"
                            value={extDepartment}
                            onChange={(e) => setExtDepartment(e.target.value)}
                            placeholder="e.g. Computer Science"
                            className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ext-gender"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Gender <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <select
                          id="ext-gender"
                          value={extGender}
                          onChange={(e) => setExtGender(e.target.value)}
                          className="w-full px-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                          required
                        >
                          <option value="">Select Gender</option>
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                          <option value="NON_BINARY">Non-binary</option>
                          <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ext-year"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Year of Study <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <select
                          id="ext-year"
                          value={extYearOfStudy}
                          onChange={(e) => setExtYearOfStudy(e.target.value)}
                          className="w-full px-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                          required
                        >
                          <option value="">Select Year</option>
                          <option value="1">1st Year</option>
                          <option value="2">2nd Year</option>
                          <option value="3">3rd Year</option>
                          <option value="4">4th Year</option>
                          <option value="PG">Postgraduate</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="ext-institution"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          College / Institution Name <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <div className="relative">
                          <Building2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                          <input
                            id="ext-institution"
                            type="text"
                            value={extInstitution}
                            onChange={(e) => setExtInstitution(e.target.value)}
                            placeholder="College / University Name"
                            className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                            autoComplete="organization"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="ext-phone"
                          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                        >
                          Phone Number <span className="text-[var(--accent-strong)]">*</span>
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                          <input
                            id="ext-phone"
                            type="tel"
                            value={extPhone}
                            onChange={(e) => setExtPhone(e.target.value)}
                            placeholder="+91 9876543210"
                            className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                            autoComplete="tel"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isRequestingOtp}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isRequestingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Code...</span>
                        </>
                      ) : (
                        <>
                          <span>Create Account &amp; Send Code</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <p className="text-center text-xs text-[var(--text-secondary)] font-medium">
                      Already have an external account?{' '}
                      <button
                        type="button"
                        onClick={() => switchExternalTab('SIGN_IN')}
                        className="font-bold text-[var(--accent-strong)] hover:underline cursor-pointer"
                      >
                        Sign In with Email
                      </button>
                    </p>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default LoginPageClient;
