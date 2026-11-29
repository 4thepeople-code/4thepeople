'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useStudentActivationRequestMutation,
  useStudentActivationConfirmMutation,
} from '@/lib/api/auth';
import { useDepartments } from '@/lib/api/departments';
import PublicLayout from '@/components/public/PublicLayout';
import BrandLogo from '@/components/landing/BrandLogo';
import { LBRCE_LOGO_URL } from '@/components/public/PublicNavbar';
import {
  KeyRound,
  User,
  Phone,
  BookOpen,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  GraduationCap,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Building2,
  ShieldCheck,
} from 'lucide-react';

export interface ActivatePageClientProps {
  slug: string;
  initialRollNumber?: string;
}

export function ActivatePageClient({ slug, initialRollNumber = '' }: ActivatePageClientProps) {
  const router = useRouter();
  const collegeDisplay = slug.toUpperCase();

  // Wizard state: 1 = Request Code, 2 = Verify & Set Password
  const [step, setStep] = useState<1 | 2>(1);

  // Form inputs
  const [rollNumber, setRollNumber] = useState(initialRollNumber);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [gender, setGender] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status & feedback
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const requestMutation = useStudentActivationRequestMutation();
  const confirmMutation = useStudentActivationConfirmMutation(slug);
  const departmentsQuery = useDepartments(slug);

  // Password Policy Checks (OWASP/S1 Backend aligned)
  const passwordCriteria = {
    length: password.length >= 8 && password.length <= 128,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>_~-]/.test(password),
    noRoll:
      !rollNumber.trim() ||
      rollNumber.trim().length < 3 ||
      !password.toLowerCase().includes(rollNumber.trim().toLowerCase()),
    matches: password.length > 0 && password === confirmPassword,
  };

  const isPasswordValid =
    passwordCriteria.length &&
    passwordCriteria.upper &&
    passwordCriteria.lower &&
    passwordCriteria.number &&
    passwordCriteria.special &&
    passwordCriteria.noRoll;

  // Handle Step 1: Request Code
  const handleRequestCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setRequestNotice(null);

    const cleanRoll = rollNumber.trim().toUpperCase();
    if (!cleanRoll) {
      setErrorMessage('Please enter your institutional Roll Number.');
      return;
    }

    try {
      const res = await requestMutation.mutateAsync({ rollNumber: cleanRoll });
      const msg =
        res?.message ||
        'If this roll number is registered, an activation code has been sent to your institutional email.';
      setRequestNotice(msg);
      setStep(2);

      // Start 60s cooldown timer
      setCooldownSeconds(60);
      const interval = setInterval(() => {
        setCooldownSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Unable to dispatch activation code. Please try again.');
      setErrorMessage(msg);
    }
  };

  // Handle Step 2: Confirm Code & Activate
  const handleConfirmActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanRoll = rollNumber.trim().toUpperCase();
    const cleanCode = code.trim();
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();

    if (!cleanRoll) {
      setErrorMessage('Roll number is missing.');
      return;
    }
    if (!cleanName || cleanName.length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!cleanPhone) {
      setErrorMessage('Please enter your phone number.');
      return;
    }
    if (!department) {
      setErrorMessage('Please select your department.');
      return;
    }
    if (!gender) {
      setErrorMessage('Please select your gender.');
      return;
    }
    if (!yearOfStudy) {
      setErrorMessage('Please select your year of study.');
      return;
    }
    if (!cleanCode) {
      setErrorMessage('Please enter the 6-digit verification code.');
      return;
    }
    if (!isPasswordValid) {
      setErrorMessage('Please satisfy all password security requirements below.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    try {
      await confirmMutation.mutateAsync({
        rollNumber: cleanRoll,
        code: cleanCode,
        password,
        name: cleanName,
        phone: cleanPhone,
        department,
        gender,
        yearOfStudy,
      });

      // Redirect to login with prefilled roll number and success banner
      router.push(`/college/${slug}/login?activated=true&rollNumber=${encodeURIComponent(cleanRoll)}`);
    } catch (err: unknown) {
      const resData = (
        err as {
          response?: { data?: { message?: string; attemptsRemaining?: number; code?: string } };
        }
      )?.response?.data;
      const msg = resData?.message || (err instanceof Error ? err.message : 'Activation failed.');
      setErrorMessage(msg);
      if (typeof resData?.attemptsRemaining === 'number') {
        setAttemptsRemaining(resData.attemptsRemaining);
      }
    }
  };

  return (
    <PublicLayout collegeSlug={slug} collegeName={collegeDisplay}>
      <div className="college-scope student-scope min-h-[calc(100vh-140px)] bg-[var(--surface-page)] text-[var(--text-primary)] flex items-center justify-center py-6 sm:py-10 px-3 sm:px-6 lg:px-8">
        <div className="w-full max-w-xl space-y-4 sm:space-y-6">
          {/* Top Brand Pill Header */}
          <div className="flex flex-col items-center justify-center gap-3">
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

            {/* Stepper Progress Pills */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] shadow-brutal-xs w-full max-w-sm mx-auto">
              <div
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all ${
                  step === 1
                    ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <span className="font-mono text-[10px]">01</span>
                <span>Request Code</span>
              </div>
              <div
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all ${
                  step === 2
                    ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <span className="font-mono text-[10px]">02</span>
                <span>Set Password</span>
              </div>
            </div>

            {/* Retro Badge & Heading */}
            <div className="text-center space-y-2 pt-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Student Onboarding</span>
              </div>

              <h1 className="font-campus text-3xl sm:text-4xl md:text-5xl uppercase leading-[0.95] tracking-wide text-[var(--text-primary)]">
                ACCOUNT <span className="text-[var(--accent-strong)]">ACTIVATION.</span>
              </h1>

              <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] max-w-md mx-auto">
                First-time setup for enrolled {collegeDisplay} students. Verify your roll number and set your secure password.
              </p>
            </div>
          </div>

          {/* Main Card Container */}
          <div className="p-4 sm:p-8 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] shadow-brutal-md space-y-5 sm:space-y-6">
            {/* Feedback Notifications */}
            {errorMessage && (
              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p>{errorMessage}</p>
                  {attemptsRemaining !== null && (
                    <p className="text-[11px] opacity-80">
                      Remaining attempts before lockout: {attemptsRemaining}
                    </p>
                  )}
                </div>
              </div>
            )}

            {requestNotice && (
              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p>{requestNotice}</p>
              </div>
            )}

            {/* STEP 1: Request Activation Code */}
            {step === 1 && (
              <form onSubmit={handleRequestCode} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="rollNumber"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    Institutional Roll Number
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="rollNumber"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. 21A91A0501"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-sm font-mono font-bold uppercase tracking-wider text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      disabled={requestMutation.isPending}
                      required
                      autoComplete="username"
                    />
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] font-medium">
                    Must match your institutional student record in {collegeDisplay}.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={requestMutation.isPending}
                    className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {requestMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Dispatching Activation Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Activation Code</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: Verify Code and Configure Password */}
            {step === 2 && (
              <form onSubmit={handleConfirmActivation} className="space-y-4">
                {/* Enrolled Student Identity Banner */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] px-3.5 py-2.5 shadow-brutal-xs">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Enrolled Student Identity
                    </p>
                    <p className="mt-0.5 text-xs font-mono font-bold text-[var(--accent-strong)] truncate">
                      {rollNumber} &bull; <span className="text-[var(--text-primary)]">{collegeDisplay}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="shrink-0 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer"
                  >
                    Change Roll
                  </button>
                </div>

                {/* Full Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fullName"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Full Name <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="fullName"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="name"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="phone"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Phone Number <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="tel"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Department & Gender */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="department"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Department <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <select
                        id="department"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        required
                      >
                        <option value="">Select Department</option>
                        {departmentsQuery.data && departmentsQuery.data.length > 0 ? (
                          departmentsQuery.data.map((dept) => (
                            <option key={dept.id} value={dept.name}>
                              {dept.name} {dept.shortCode ? `(${dept.shortCode})` : ''}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="Computer Science and Engineering">
                              Computer Science &amp; Engineering (CSE)
                            </option>
                            <option value="Information Technology">Information Technology (IT)</option>
                            <option value="Electronics and Communication Engineering">
                              Electronics &amp; Communication (ECE)
                            </option>
                            <option value="Electrical and Electronics Engineering">
                              Electrical &amp; Electronics (EEE)
                            </option>
                            <option value="Mechanical Engineering">Mechanical Engineering (MECH)</option>
                            <option value="Civil Engineering">Civil Engineering (CIVIL)</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="gender"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Gender <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    <select
                      id="gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      required
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                </div>

                {/* Year of Study */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="yearOfStudy"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                  >
                    Year of Study <span className="text-[var(--accent-strong)]">*</span>
                  </label>
                  <div className="relative">
                    <BookOpen className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <select
                      id="yearOfStudy"
                      value={yearOfStudy}
                      onChange={(e) => setYearOfStudy(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      required
                    >
                      <option value="">Select Year</option>
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="Post Graduate">Post Graduate</option>
                    </select>
                  </div>
                </div>

                {/* 6-Digit Activation Code */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="code"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      6-Digit Activation Code <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    {cooldownSeconds > 0 ? (
                      <span className="text-[11px] text-[var(--text-secondary)] font-mono font-bold">
                        Resend in {cooldownSeconds}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRequestCode}
                        className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer"
                      >
                        Resend Code
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      id="code"
                      type="text"
                      maxLength={6}
                      inputMode="numeric"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="123456"
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-base font-mono font-bold tracking-[0.3em] text-center text-[var(--text-primary)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      autoComplete="one-time-code"
                      required
                    />
                  </div>
                </div>

                {/* Password Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      New Password <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="new-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="confirmPassword"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Confirm Password <span className="text-[var(--accent-strong)]">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="new-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Password Policy Checklist */}
                <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs space-y-2 shadow-brutal-xs">
                  <p className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--text-primary)]">
                    Password Security Requirements
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    {[
                      { ok: passwordCriteria.length, label: '8+ characters' },
                      { ok: passwordCriteria.upper, label: '1 uppercase letter (A-Z)' },
                      { ok: passwordCriteria.lower, label: '1 lowercase letter (a-z)' },
                      { ok: passwordCriteria.number, label: '1 numeric digit (0-9)' },
                      { ok: passwordCriteria.special, label: '1 special character (!@#$)' },
                      { ok: passwordCriteria.noRoll, label: 'No roll number in password', warn: !passwordCriteria.noRoll },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center gap-1.5">
                        {item.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle
                            className={`w-3.5 h-3.5 shrink-0 ${
                              item.warn ? 'text-red-500' : 'text-[var(--text-muted)]'
                            }`}
                          />
                        )}
                        <span
                          className={
                            item.ok
                              ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                              : item.warn
                              ? 'text-red-600 dark:text-red-400 font-semibold'
                              : 'text-[var(--text-secondary)]'
                          }
                        >
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={confirmMutation.isPending || !isPasswordValid || password !== confirmPassword}
                    className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {confirmMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Activating Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Confirm &amp; Complete Activation</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Footer Navigation */}
            <div className="pt-4 border-t-2 border-[var(--border-soft)] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">
                  Already activated your account?
                </span>
                <Link
                  href={`/college/${slug}/login`}
                  className="inline-flex items-center gap-1 font-bold text-[var(--accent-strong)] hover:underline"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Sign In as Student</span>
                </Link>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs pt-1">
                <span className="text-[var(--text-secondary)] font-medium">
                  Need to view campus events?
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

export default ActivatePageClient;
