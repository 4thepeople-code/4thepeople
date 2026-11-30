'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import PlatformAdminLoginClient from '@/app/admin/login/PlatformAdminLoginClient';
import BrandLogo from '@/components/landing/BrandLogo';
import {
  Shield,
  ShieldAlert,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  Loader2,
  Building2,
  LayoutDashboard,
  ExternalLink,
  Users,
} from 'lucide-react';

export interface PlatformAdminLayoutProps {
  children: React.ReactNode;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

export function PlatformAdminLayout({
  children,
  activeTab = 'overview',
  onTabChange,
}: PlatformAdminLayoutProps) {
  const { user, loading: authLoading, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [authTimedOut, setAuthTimedOut] = useState(false);

  // Safety timer: Never block the screen on loading for more than 4 seconds
  useEffect(() => {
    if (!authLoading) return;
    const timer = setTimeout(() => {
      setAuthTimedOut(true);
    }, 4000);
    return () => clearTimeout(timer);
  }, [authLoading]);

  // Prevent background scrolling when mobile navigation drawer is open (declared at top before early returns)
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Platform Auth Guard: Strictly requires PLATFORM_SUPER_ADMIN role or isPlatformAdmin flag
  const isPlatformAuthorized =
    Boolean(user) &&
    (user?.role === 'PLATFORM_SUPER_ADMIN' || user?.isPlatformAdmin === true);

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await logout();
      router.push('/admin');
    } catch {
      router.push('/admin');
    } finally {
      setLoggingOut(false);
    }
  };

  // 1. Session verification loading state (with fallback safety timer)
  if (authLoading && !authTimedOut) {
    return (
      <div className="dashboard-scope min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)]">
        <div className="text-center space-y-3 p-8">
          <div className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/20 flex items-center justify-center mx-auto shadow-xs">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)]">
            Validating Administrator Credentials...
          </p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated State: Display Platform Admin login directly at /admin
  if (!user) {
    return <PlatformAdminLoginClient />;
  }

  // 3. Unauthorized State
  if (!isPlatformAuthorized) {
    return (
      <div className="dashboard-scope min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--ink)]">
        <div className="max-w-md w-full p-8 rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-[var(--ink)]">
              Super-Admin Access Required
            </h2>
            <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
              You are currently authenticated as{' '}
              <strong className="text-[var(--ink)] font-mono">{user.email}</strong> with role{' '}
              <strong className="text-rose-600 font-mono">{user.role}</strong>. Platform
              operations require Super-Administrator privileges.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2.5">
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs tracking-wide shadow-sm transition-colors disabled:opacity-50"
            >
              {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
              <span>Sign Out & Switch Account</span>
            </button>
            <Link
              href="/"
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--primary)] text-xs font-semibold tracking-wide transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Return to Public Directory</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authenticated Navigation Items (Same style as Manager Portal)
  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'colleges', label: 'Institutions', icon: Building2 },
    { id: 'admins', label: 'Super-Admins', icon: Users },
  ];

  const getActiveTabTitle = () => {
    const item = navItems.find((n) => n.id === activeTab);
    return item ? item.label : 'Overview';
  };

  const renderNavLinks = (onItemClick?: () => void) => (
    <nav aria-label="Main navigation" className="flex-1 min-h-0 overflow-y-auto space-y-3 px-3 py-3">
      <div>
        <p className="px-3 pb-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-soft)]">
          Operations
        </p>
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (onTabChange) onTabChange(item.id);
                    if (onItemClick) onItemClick();
                  }}
                  className={`w-full flex min-h-10 sm:min-h-11 items-center gap-3 rounded-xl px-3 text-xs sm:text-sm font-semibold transition-colors duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--primary)] cursor-pointer text-left ${
                    isActive
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-bold'
                      : 'text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/60 hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );

  const renderSidebarBrand = (isMobile = false) => (
    <div className={`px-4 py-3 sm:py-3.5 ${isMobile ? '' : 'border-b border-[var(--line)]'}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <BrandLogo size="sm" />
        <span
          aria-hidden="true"
          className="h-6 w-px bg-[var(--line)] inline-block self-center opacity-70"
        />
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
            <Shield className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block truncate">
              4 THE PEOPLE
            </span>
            <span className="text-[9px] font-medium uppercase tracking-wider text-[var(--ink-soft)] block truncate">
              Super Admin
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderSidebarFooter = () => (
    <div className="border-t border-[var(--line)] p-3 space-y-2 bg-[var(--surface)]">
      {user && (
        <div className="px-2 pb-0.5 text-xs text-[var(--ink-soft)]">
          <span className="sr-only">Signed in as: </span>
          <span className="font-semibold text-[var(--ink)] truncate block text-xs">
            {user.name || user.email}
          </span>
          <span className="text-[10px] text-[var(--ink-soft)] truncate block font-mono">
            {user.email}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-2.5 text-xs font-bold text-[var(--primary)] shadow-xs hover:bg-[var(--primary)] hover:text-[var(--on-primary)] transition-all"
          title="Public Platform"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Public</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer disabled:opacity-50"
        >
          {loggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="dashboard-scope min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col font-sans antialiased">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar (Same style as Manager Portal) */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)] md:flex">
          {renderSidebarBrand()}
          {renderNavLinks()}
          {renderSidebarFooter()}
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Sticky Header */}
          <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md">
            <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-2 md:gap-3 px-3 sm:px-6 lg:px-8">
              <div className="min-w-0 flex-1 flex items-center gap-2">
                {/* Mobile Hamburger Button */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                  aria-expanded={mobileMenuOpen}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--line)] text-[var(--ink)] transition-colors hover:bg-[var(--primary-soft)]/60 focus-visible:outline-hidden md:hidden cursor-pointer"
                >
                  <Menu className="h-4 w-4" />
                </button>

                <div className="flex md:hidden items-center gap-2 shrink-0">
                  <BrandLogo size="sm" className="shrink-0" />
                </div>

                <span className="hidden sm:inline truncate font-display text-base font-bold text-[var(--ink)] md:text-lg">
                  Super Admin
                </span>
                <span className="hidden sm:inline text-[var(--line)] font-normal">/</span>
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)] truncate">
                  {getActiveTabTitle()}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Dark / Light Mode Toggle */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-xl border border-[var(--line)] text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/60 hover:text-[var(--ink)] transition-colors cursor-pointer"
                  title="Toggle Theme"
                >
                  {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
                </button>

                {/* Logout Button in Header */}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="hidden sm:inline-flex min-h-9 sm:min-h-10 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Content Body */}
          <main id="dashboard-content" className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full">
            {children}
          </main>

          {/* Clean Minimal Platform Footer */}
          <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-4 text-center text-xs text-[var(--ink-soft)]">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span className="font-semibold text-[var(--ink)]">
                4 THE PEOPLE Platform Operations
              </span>
              <span>© {new Date().getFullYear()} 4thepeople. All rights reserved.</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Mobile Drawer (Same style as Manager Portal) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative flex w-full max-w-xs flex-1 flex-col bg-[var(--surface)] border-r border-[var(--line)] z-10">
            <div className="flex items-center justify-between border-b border-[var(--line)] pr-2">
              {renderSidebarBrand(true)}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--ink-soft)] hover:bg-[var(--primary-soft)] hover:text-[var(--ink)]"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderNavLinks(() => setMobileMenuOpen(false))}
            {renderSidebarFooter()}
          </div>
        </div>
      )}
    </div>
  );
}

export default PlatformAdminLayout;
