'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useMyClubsQuery } from '@/lib/api/manager';
import BrandLogo from '@/components/landing/BrandLogo';
import { LBRCE_LOGO_URL } from '@/components/public/PublicNavbar';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  ChevronRight,
  ExternalLink,
  Sun,
  Moon,
  ShieldAlert,
  LogIn,
} from 'lucide-react';

export interface ManagerLayoutProps {
  slug: string;
  children: React.ReactNode;
}

export function ManagerLayout({ slug, children }: ManagerLayoutProps) {
  const { user, loading: authLoading, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Computes path depending on whether user is on a direct /college/[slug] path or subdomain
  const getCanonicalPath = (subPath: string) => {
    if (pathname.startsWith(`/college/${slug}`)) {
      return subPath === '/' ? `/college/${slug}` : `/college/${slug}${subPath}`;
    }
    return subPath;
  };

  const dashboardHref = getCanonicalPath('/manager');
  const clubsHref = getCanonicalPath('/manager/clubs');
  const profileHref = getCanonicalPath('/manager/profile');
  const publicHref = getCanonicalPath('/');
  const loginHref = getCanonicalPath('/login/manager');

  const mainNavItems = [
    { label: 'Overview', href: dashboardHref, icon: LayoutDashboard },
    { label: 'My clubs', href: clubsHref, icon: Building2 },
  ];

  const accountNavItems = [
    { label: 'Profile', href: profileHref, icon: UserIcon },
  ];

  const getBreadcrumb = () => {
    if (pathname.includes('/manager/profile')) return 'Profile Settings';
    if (pathname.includes('/events/create')) return 'Create Event';
    if (pathname.includes('/events/')) return 'Event Management';
    if (pathname.includes('/manager/clubs/') && pathname.split('/').length > 5) return 'Club Management';
    if (pathname.includes('/manager/clubs')) return 'My clubs';
    return 'Overview';
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      window.location.assign(loginHref);
    } catch {
      window.location.assign(publicHref);
    }
  };

  // If user is a College Administrator, redirect them to the College Admin Command Center
  React.useEffect(() => {
    if (user && user.role === 'COLLEGE_ADMIN') {
      const adminHref =
        typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
          ? `/college/${slug}/admin`
          : '/admin';
      router.replace(adminHref);
    }
  }, [user, slug, router]);

  // Fetch user's managed clubs to authorize role 'USER' with manager memberships
  const { data: myClubs = [], isLoading: clubsLoading } = useMyClubsQuery(slug, !!user && user.role !== 'COLLEGE_ADMIN');

  // Prevent background scrolling when mobile navigation drawer is open (declared at top level before early returns)
  React.useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Auth Guard: In PostgreSQL RLS, manager user.role is 'USER' with active manager memberships
  const isManager = myClubs.length > 0;
  const isAuthorized = Boolean(user && (user.role === 'MANAGER' || isManager));
  const validating = authLoading || (user && user.role !== 'COLLEGE_ADMIN' && !isAuthorized && clubsLoading);

  if (user && user.role === 'COLLEGE_ADMIN') {
    return (
      <div className="dashboard-scope manager-dashboard-scope min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
            College Administrator detected. Redirecting to Admin Command Center...
          </p>
        </div>
      </div>
    );
  }

  if (isLoggingOut) {
    return (
      <div className="dashboard-scope manager-dashboard-scope min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)]">
            Signing out...
          </p>
        </div>
      </div>
    );
  }

  if (validating) {
    return (
      <div className="dashboard-scope manager-dashboard-scope min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)]">
            Validating Manager Credentials...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    const isStudentWithoutClubs = Boolean(user && user.role === 'USER' && !isManager);
    const studentHref =
      typeof window !== 'undefined' && window.location.pathname.startsWith(`/college/${slug}`)
        ? `/college/${slug}/student`
        : '/student';

    return (
      <div className="dashboard-scope manager-dashboard-scope min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--ink)]">
        <div className="max-w-md w-full p-8 rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-xl text-center space-y-5">
          <div
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${
              isStudentWithoutClubs
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                : 'bg-[var(--secondary-soft)] border-[var(--secondary)]/30 text-[var(--secondary)]'
            }`}
          >
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-[var(--ink)]">
              {isStudentWithoutClubs ? 'No Managed Clubs Assigned' : 'Manager Access Required'}
            </h2>
            <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
              {isStudentWithoutClubs ? (
                <>
                  Your account is active, but you have not been assigned as a manager to any student clubs in{' '}
                  <strong className="text-[var(--primary)]">{slug ? slug.toUpperCase() : 'this campus'}</strong> yet.
                  Please ask your College Administrator to link you to a club in the College Admin Portal.
                </>
              ) : (
                <>
                  This workspace is restricted to authorized Club and Event Managers of{' '}
                  <strong className="text-[var(--primary)]">{slug ? slug.toUpperCase() : 'this campus'}</strong>.
                </>
              )}
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            {isStudentWithoutClubs ? (
              <>
                <Link
                  href={studentHref}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] font-semibold text-xs tracking-wide shadow-sm hover:bg-[var(--primary-strong)] transition-colors"
                >
                  <span>Go to Student Portal</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/50 hover:text-[var(--ink)] text-xs font-semibold tracking-wide transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <a
                  href={`${loginHref}?returnUrl=${encodeURIComponent(pathname)}`}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] font-semibold text-xs tracking-wide shadow-sm hover:bg-[var(--primary-strong)] transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Manager Portal Login</span>
                </a>

                <a
                  href={publicHref}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--primary)] text-xs font-semibold tracking-wide transition-colors"
                >
                  <span>Return to Public Directory</span>
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const renderNavLinks = (onItemClick?: () => void) => (
    <nav aria-label="Main navigation" className="flex-1 min-h-0 overflow-y-auto space-y-3 px-3 py-3">
      <div>
        <p className="px-3 pb-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-soft)]">
          Main
        </p>
        <ul className="space-y-1">
          {mainNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === dashboardHref
                ? pathname === dashboardHref
                : pathname.startsWith(item.href);

            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onItemClick}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-10 sm:min-h-11 items-center gap-3 rounded-xl px-3 text-xs sm:text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                    isActive
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-bold'
                      : 'text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/60 hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <p className="px-3 pb-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-soft)]">
          Account
        </p>
        <ul className="space-y-1">
          {accountNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);

            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onItemClick}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-10 sm:min-h-11 items-center gap-3 rounded-xl px-3 text-xs sm:text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                    isActive
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-bold'
                      : 'text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/60 hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );

  const isLbrce = slug?.toLowerCase() === 'lbrce';
  const collegeLogoUrl = isLbrce ? LBRCE_LOGO_URL : undefined;

  const renderSidebarBrand = (isMobile = false) => (
    <div className={`px-4 py-3 sm:py-3.5 ${isMobile ? '' : 'border-b border-[var(--line)]'}`}>
      <Link href={dashboardHref} className="group flex items-center gap-2.5 min-w-0">
        <BrandLogo size="sm" />
        <span
          aria-hidden="true"
          className="h-6 w-px bg-[var(--line)] inline-block self-center opacity-70"
        />
        <div className="flex items-center gap-2 min-w-0">
          {collegeLogoUrl ? (
            <img
              src={collegeLogoUrl}
              alt={`${slug.toUpperCase()} Logo`}
              className="h-7 w-7 rounded-full object-contain border border-[var(--line)] bg-white p-0.5 shadow-xs shrink-0 group-hover:scale-105 transition-transform"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[var(--primary)] font-display text-[11px] font-bold text-[var(--on-primary)]">
              {slug ? slug.charAt(0).toUpperCase() : '4'}
            </span>
          )}
          <div className="min-w-0">
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block truncate">
              {slug ? slug.toUpperCase() : 'CAMPUS'}
            </span>
            <span className="text-[9px] font-medium uppercase tracking-wider text-[var(--ink-soft)] block truncate">
              Manager
            </span>
          </div>
        </div>
      </Link>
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
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <Link
          href={publicHref}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-2.5 text-xs font-bold text-[var(--primary)] shadow-xs hover:bg-[var(--primary)] hover:text-[var(--on-primary)] transition-all"
          title="Public Campus Directory"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Campus</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="dashboard-scope manager-dashboard-scope min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col font-sans antialiased">
      <a
        href="#dashboard-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--on-primary)]"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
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
                {/* Mobile hamburger */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="dashboard-drawer"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--line)] text-[var(--ink)] transition-colors hover:bg-[var(--primary-soft)]/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:hidden motion-reduce:transition-none"
                >
                  <Menu className="h-4 w-4" />
                </button>

                <Link href={dashboardHref} className="flex md:hidden items-center gap-2 shrink-0">
                  <BrandLogo size="sm" className="shrink-0" />
                  {collegeLogoUrl && (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-5 w-px bg-[var(--line)] shrink-0"
                      />
                      <img
                        src={collegeLogoUrl}
                        alt="Logo"
                        className="h-7 w-7 rounded-full object-contain bg-white border border-[var(--line)] p-0.5 shrink-0"
                      />
                    </>
                  )}
                </Link>
                <span className="hidden sm:inline truncate font-display text-base font-bold text-[var(--ink)] md:text-lg">
                  {slug ? slug.toUpperCase() : 'CAMPUS'}
                </span>
                <span className="hidden sm:inline text-[var(--line)] font-normal">/</span>
                <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)] truncate">
                  {getBreadcrumb()}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Link
                  href={
                    myClubs.length > 0
                      ? `/college/${slug}/manager/clubs/${myClubs[0].id}/events/create`
                      : clubsHref
                  }
                  className="inline-flex min-h-9 sm:min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 text-[11px] sm:text-xs font-bold tracking-wide transition-colors bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--primary-strong)] shadow-xs whitespace-nowrap"
                >
                  <span>Create event</span>
                </Link>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-xl border border-[var(--line)] text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/60 hover:text-[var(--ink)] transition-colors"
                  title="Toggle Theme"
                >
                  {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                </button>

                {/* Quick Top Bar Logout for Instant Mobile Access */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Viewport Outlet */}
          <main id="dashboard-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Drawer (Mobile Navigation Modal) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="presentation">
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-xs transition-opacity"
          />
          <div
            id="dashboard-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation drawer"
            tabIndex={-1}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] h-[100dvh] max-h-[100dvh] flex-col justify-between border-r border-[var(--line)] bg-[var(--surface)] shadow-2xl outline-hidden animate-in slide-in-from-left duration-200"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] pr-2 shrink-0">
              <div className="flex-1 min-w-0">
                {renderSidebarBrand(true)}
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[var(--ink-soft)] hover:bg-[var(--primary-soft)]/60 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="shrink-0">{renderSidebarFooter()}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManagerLayout;
