'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  usePlatformAdminLoginMutation,
  usePlatformSetupStatusQuery,
  useInitialPlatformSetupMutation,
} from '@/lib/api/auth';
import QRCodeDisplay from '@/components/platform/QRCodeDisplay';
import BrandLogo from '@/components/landing/BrandLogo';
import {
  Shield,
  ShieldCheck,
  KeyRound,
  Mail,
  User,
  Loader2,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';

type LoginStep = 'CREDENTIALS' | 'TOTP_VERIFY' | 'TOTP_SETUP' | 'INITIAL_SETUP_FORM' | 'INITIAL_SETUP_TOTP';

export function PlatformAdminLoginClient() {
  const router = useRouter();
  const { user, loading: authLoading, login } = useAuth();

  // Queries & Mutations
  const { data: setupStatus, isLoading: statusLoading } = usePlatformSetupStatusQuery();
  const loginMutation = usePlatformAdminLoginMutation();
  const initialSetupMutation = useInitialPlatformSetupMutation();

  // Form State
  const [step, setStep] = useState<LoginStep>('CREDENTIALS');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Setup / QR Data from server
  const [setupData, setSetupData] = useState<{
    secret?: string;
    otpauthUrl?: string;
    liveCode?: string;
    secondsRemaining?: number;
  } | null>(null);

  // If already authenticated, redirect to platform dashboard
  useEffect(() => {
    if (!authLoading && user && (user.role === 'PLATFORM_SUPER_ADMIN' || user.isPlatformAdmin)) {
      router.replace('/admin');
    }
  }, [user, authLoading, router]);

  // If setup status returns not initialized, switch to INITIAL_SETUP_FORM
  useEffect(() => {
    if (setupStatus && !setupStatus.isInitialized) {
      setStep('INITIAL_SETUP_FORM');
    }
  }, [setupStatus]);

  const handleTotpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
    setTotpCode(clean);
  };

  const handleCopyKey = (keyText: string) => {
    navigator.clipboard.writeText(keyText);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  // =========================================================================
  // Initial Setup Handlers (First-Run when count === 0)
  // =========================================================================
  const handleInitialSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!name.trim() || !email.trim() || !password) {
      setValidationError('Please fill in all fields.');
      return;
    }

    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters long.');
      return;
    }

    try {
      const response = await initialSetupMutation.mutateAsync({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      if (response && response.success) {
        const totp = response.data?.totp;
        if (totp) {
          setSetupData({
            secret: totp.secret,
            otpauthUrl: totp.otpauthUrl,
            liveCode: totp.liveCode,
            secondsRemaining: totp.secondsRemaining,
          });
          setStep('INITIAL_SETUP_TOTP');
        } else {
          router.push('/admin');
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Initial setup failed';
      setValidationError(msg);
    }
  };

  const handleInitialSetupTotpConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpCode || totpCode.length !== 6) {
      setValidationError('Please enter the 6-digit code to confirm.');
      return;
    }
    login(
      {
        id: 'platform-root-admin',
        userId: 'platform-root-admin',
        email: email.trim().toLowerCase(),
        name: name.trim(),
        role: 'PLATFORM_SUPER_ADMIN',
        isPlatformAdmin: true,
      },
      null
    );
    router.push('/admin');
  };

  // =========================================================================
  // Standard 2-Step Login Handlers
  // =========================================================================
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setValidationError('Please enter your administrator email.');
      return;
    }

    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setValidationError('Please enter a valid administrator email address.');
      return;
    }

    if (!password) {
      setValidationError('Please enter your password.');
      return;
    }

    try {
      const response = await loginMutation.mutateAsync({
        email: cleanEmail,
        password,
      });

      if (response && response.success) {
        const data = response.data;

        // Case 1: Requires TOTP Verification code
        if (data?.requiresTotp) {
          setStep('TOTP_VERIFY');
          return;
        }

        // Case 2: Requires TOTP Setup (first time login, QR code)
        if (data?.requiresTotpSetup && data.setup) {
          setSetupData({
            secret: data.setup.secret,
            otpauthUrl: data.setup.otpauthUrl,
            liveCode: data.setup.liveCode,
            secondsRemaining: data.setup.secondsRemaining,
          });
          setStep('TOTP_SETUP');
          return;
        }

        // Case 3: Already authenticated in 1 step
        const adminData = data?.admin;
        if (adminData) {
          login(
            {
              id: adminData.id || 'platform-admin',
              userId: adminData.id || 'platform-admin',
              email: adminData.email || cleanEmail,
              name: adminData.name || 'Platform Super-Admin',
              role: 'PLATFORM_SUPER_ADMIN',
              isPlatformAdmin: true,
            },
            null
          );
          router.push('/admin');
        }
      }
    } catch {
      // Error handled by mutation
    }
  };

  const handleTotpVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!totpCode || totpCode.length !== 6) {
      setValidationError('Please enter the complete 6-digit authenticator code.');
      return;
    }

    try {
      const response = await loginMutation.mutateAsync({
        email: email.trim().toLowerCase(),
        password,
        totpCode,
        totp: totpCode,
        setupSecret: step === 'TOTP_SETUP' ? setupData?.secret : undefined,
      });

      if (response && response.success) {
        const data = response.data;
        const adminData = data?.admin;

        if (adminData) {
          login(
            {
              id: adminData.id || 'platform-admin',
              userId: adminData.id || 'platform-admin',
              email: adminData.email || email,
              name: adminData.name || 'Platform Super-Admin',
              role: 'PLATFORM_SUPER_ADMIN',
              isPlatformAdmin: true,
            },
            null
          );
        }

        router.push('/admin');
      }
    } catch {
      setTotpCode('');
    }
  };

  const errorMessage =
    validationError ||
    (loginMutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
    (initialSetupMutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
    (loginMutation.error instanceof Error ? loginMutation.error.message : null);

  return (
    <div className="college-scope min-h-screen bg-[var(--surface-page)] text-[var(--text-primary)] flex items-center justify-center py-6 sm:py-12 px-3 sm:px-6 lg:px-8">
      <div className="w-full max-w-lg space-y-4 sm:space-y-6">
        {/* Top Master Brand Pill */}
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-2 shadow-brutal-xs">
            <BrandLogo size="md" variant="dark" />
            <span className="h-9 w-px bg-[var(--border-strong)] opacity-70" />
            <div className="flex items-center gap-1.5 text-[var(--accent-strong)]">
              <Shield className="w-5 h-5" />
              <span className="font-display text-[10px] font-black uppercase tracking-wider text-[var(--accent-strong)] text-center leading-none">
                SUPER ADMIN
              </span>
            </div>
          </div>

          {/* Retro Badge & Heading */}
          <div className="text-center space-y-2 pt-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {step === 'INITIAL_SETUP_FORM'
                  ? 'First-Time Platform Setup'
                  : step === 'TOTP_VERIFY' || step === 'TOTP_SETUP'
                  ? 'Two-Factor Authentication'
                  : 'Master Command Center'}
              </span>
            </div>

            <h1 className="font-campus text-3xl sm:text-4xl md:text-5xl uppercase leading-[0.95] tracking-wide text-[var(--text-primary)]">
              SUPER ADMIN <span className="text-[var(--accent-strong)]">PORTAL.</span>
            </h1>

            <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] max-w-md mx-auto">
              Cryptographically isolated platform administration for institution governance &amp; global operations.
            </p>
          </div>
        </div>

        {/* Main Card Container */}
        <div className="p-4 sm:p-8 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] shadow-brutal-md space-y-5 sm:space-y-6">
          {statusLoading ? (
            <div className="py-10 text-center text-[var(--text-secondary)]">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[var(--accent-strong)] mb-2.5" />
              <p className="text-xs font-medium">Checking platform initialization status...</p>
            </div>
          ) : (
            <div className="space-y-5">
              {errorMessage && (
                <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200 text-xs font-bold shadow-brutal-xs flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <p>{errorMessage}</p>
                </div>
              )}

              {/* 1. INITIAL SETUP WIZARD (When 0 Admins Exist) */}
              {step === 'INITIAL_SETUP_FORM' && (
                <form onSubmit={handleInitialSetupSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="setupName"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="setupName"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Master Administrator"
                        required
                        className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="setupEmail"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="setupEmail"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@4thepeople.in"
                        required
                        className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="setupPassword"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Master Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="setupPassword"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        required
                        className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={initialSetupMutation.isPending}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {initialSetupMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Initializing Platform...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Initialize Super-Admin</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* 2. INITIAL SETUP TOTP (Show QR Code) */}
              {step === 'INITIAL_SETUP_TOTP' && setupData && (
                <div className="space-y-5 text-center">
                  {setupData.otpauthUrl && (
                    <div className="flex justify-center py-1">
                      <QRCodeDisplay value={setupData.otpauthUrl} size={184} />
                    </div>
                  )}

                  <div className="text-left bg-[var(--surface-tile)] p-3.5 rounded-2xl border-2 border-[var(--border-strong)] shadow-brutal-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block mb-1">
                      Manual Entry Secret Key:
                    </span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs font-mono font-bold text-[var(--accent-strong)] flex-1 break-all select-all">
                        {setupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyKey(setupData.secret || '')}
                        className="px-2.5 py-1 bg-[var(--surface-card)] rounded-lg text-xs font-bold uppercase border-2 border-[var(--border-strong)] shadow-brutal-xs flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleInitialSetupTotpConfirm} className="space-y-4">
                    <div className="space-y-1.5 text-left">
                      <label
                        htmlFor="initTotp"
                        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                      >
                        Enter 6-Digit Authenticator Code
                      </label>
                      <input
                        id="initTotp"
                        type="text"
                        maxLength={6}
                        inputMode="numeric"
                        value={totpCode}
                        onChange={handleTotpChange}
                        placeholder="123456"
                        required
                        className="w-full py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] font-mono text-center text-xl font-bold tracking-[0.3em] text-[var(--text-primary)] shadow-brutal-xs focus:outline-hidden focus:border-[var(--accent-strong)]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={totpCode.length !== 6}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <span>Confirm &amp; Launch Admin Portal</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}

              {/* 3. STANDARD CREDENTIALS STEP */}
              {step === 'CREDENTIALS' && (
                <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="adminEmail"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="adminEmail"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@4thepeople.in"
                        required
                        autoComplete="email"
                        disabled={loginMutation.isPending}
                        className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="adminPassword"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Master Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="adminPassword"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        autoComplete="current-password"
                        disabled={loginMutation.isPending}
                        className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-xs sm:text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:outline-hidden focus:border-[var(--accent-strong)] shadow-brutal-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loginMutation.isPending}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {loginMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying Credentials...</span>
                        </>
                      ) : (
                        <>
                          <span>Continue to Two-Factor Auth</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* 4. TOTP VERIFY STEP */}
              {step === 'TOTP_VERIFY' && (
                <form onSubmit={handleTotpVerifySubmit} className="space-y-4">
                  <div className="flex items-center justify-between pb-1">
                    <button
                      type="button"
                      onClick={() => setStep('CREDENTIALS')}
                      className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Login</span>
                    </button>
                    <span className="text-xs font-mono font-bold text-[var(--text-primary)] truncate">
                      {email}
                    </span>
                  </div>

                  <div className="space-y-2 text-center">
                    <label
                      htmlFor="totpCode"
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                    >
                      Enter 6-Digit Authenticator Code
                    </label>
                    <div className="relative max-w-[240px] mx-auto">
                      <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="totpCode"
                        type="text"
                        maxLength={6}
                        inputMode="numeric"
                        value={totpCode}
                        onChange={handleTotpChange}
                        placeholder="123456"
                        autoFocus
                        required
                        className="w-full pl-9 pr-3 py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] font-mono text-center text-xl font-bold tracking-[0.3em] text-[var(--text-primary)] shadow-brutal-xs focus:outline-hidden focus:border-[var(--accent-strong)]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loginMutation.isPending || totpCode.length !== 6}
                    className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {loginMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying Token...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Authenticate Session</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* 5. TOTP SETUP STEP (First-time 2FA registration) */}
              {step === 'TOTP_SETUP' && setupData && (
                <div className="space-y-5">
                  <div className="space-y-1 text-center">
                    <h2 className="text-sm font-extrabold uppercase text-[var(--text-primary)]">
                      Scan Authenticator QR Code
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Scan with Google Authenticator, 1Password, or Authy to configure 2FA.
                    </p>
                  </div>

                  {setupData.otpauthUrl && (
                    <div className="flex justify-center py-1">
                      <QRCodeDisplay value={setupData.otpauthUrl} size={184} />
                    </div>
                  )}

                  <div className="bg-[var(--surface-tile)] p-3.5 rounded-2xl border-2 border-[var(--border-strong)] shadow-brutal-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block mb-1">
                      Manual Secret Key:
                    </span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs font-mono font-bold text-[var(--accent-strong)] flex-1 break-all select-all">
                        {setupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyKey(setupData.secret || '')}
                        className="px-2.5 py-1 bg-[var(--surface-card)] rounded-lg text-xs font-bold uppercase border-2 border-[var(--border-strong)] shadow-brutal-xs flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleTotpVerifySubmit} className="space-y-4">
                    <div className="space-y-1.5 text-center">
                      <label
                        htmlFor="setupTotpCode"
                        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]"
                      >
                        Enter 6-Digit Code Generated by App
                      </label>
                      <input
                        id="setupTotpCode"
                        type="text"
                        maxLength={6}
                        inputMode="numeric"
                        value={totpCode}
                        onChange={handleTotpChange}
                        placeholder="123456"
                        required
                        className="w-full py-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] font-mono text-center text-xl font-bold tracking-[0.3em] text-[var(--text-primary)] shadow-brutal-xs focus:outline-hidden focus:border-[var(--accent-strong)]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loginMutation.isPending || totpCode.length !== 6}
                      className="w-full min-h-[46px] py-3 sm:py-3.5 px-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-strong)] hover:bg-[var(--accent-strong-deep)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-brutal-xs hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {loginMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying &amp; Enrolling...</span>
                        </>
                      ) : (
                        <>
                          <span>Enroll 2FA &amp; Launch Admin</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* High Security Indicators & Back to Directory */}
          <div className="pt-4 border-t-2 border-[var(--border-soft)] space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] text-center flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-strong)]" />
                <span>Host-Only Cookie</span>
              </span>
              <span>&bull;</span>
              <span>Anti-Replay Cache</span>
              <span>&bull;</span>
              <span>IP Rate Throttled</span>
            </div>

            <div className="text-center pt-1">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Public Directory</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PlatformAdminLoginClient;
