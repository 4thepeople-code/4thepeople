'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Compass,
  Home,
  ArrowLeft,
  Calendar,
  Building2,
  LogIn,
  Search,
  Sparkles,
  HelpCircle,
  FolderGit2,
} from 'lucide-react';
import PublicLayout from '@/components/public/PublicLayout';

export interface NotFoundViewProps {
  collegeSlug?: string;
  collegeName?: string;
  collegeLogo?: string;
}

export function NotFoundView({
  collegeSlug: propCollegeSlug,
  collegeName: propCollegeName,
  collegeLogo,
}: NotFoundViewProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Detect college slug from prop or URL pathname (/college/[slug]/...)
  const detectedSlug = React.useMemo(() => {
    if (propCollegeSlug) return propCollegeSlug.toLowerCase();
    if (!pathname) return undefined;
    const match = pathname.match(/^\/college\/([^/]+)/i);
    return match ? match[1].toLowerCase() : undefined;
  }, [propCollegeSlug, pathname]);

  const isCollege = Boolean(detectedSlug);
  const collegeDisplay =
    propCollegeName || (detectedSlug ? detectedSlug.toUpperCase() : '4 THE PEOPLE');

  // Compute canonical navigation destinations
  const homeHref = isCollege ? `/college/${detectedSlug}` : '/';
  const eventsHref = isCollege ? `/college/${detectedSlug}#upcoming-events` : '/#features';
  const clubsHref = isCollege ? `/college/${detectedSlug}/clubs` : '/#colleges';
  const departmentsHref = isCollege ? `/college/${detectedSlug}/departments` : '/#colleges';
  const loginHref = isCollege ? `/college/${detectedSlug}/login` : '/login';

  const handleGoBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(homeHref);
    }
  };

  const quickLinks = [
    {
      title: 'Upcoming Events',
      description: isCollege
        ? 'Browse campus hackathons, workshops & fests'
        : 'Discover inter-college events & conferences',
      href: eventsHref,
      icon: Calendar,
      badge: 'Live',
    },
    {
      title: 'Clubs Directory',
      description: isCollege
        ? `Explore active student societies at ${collegeDisplay}`
        : 'Find collegiate technical, cultural & sports clubs',
      href: clubsHref,
      icon: Building2,
      badge: 'Directory',
    },
    {
      title: isCollege ? 'Academic Departments' : 'Explore Colleges',
      description: isCollege
        ? 'View engineering branches & affiliated clubs'
        : 'Find your institution in our collegiate network',
      href: departmentsHref,
      icon: isCollege ? FolderGit2 : Compass,
      badge: isCollege ? 'Branches' : 'Campuses',
    },
    {
      title: 'Portal Access',
      description: isCollege
        ? 'Sign in to Student or Club Manager portal'
        : 'Access your account or administrator command center',
      href: loginHref,
      icon: LogIn,
      badge: 'Login',
    },
  ];

  return (
    <PublicLayout
      collegeSlug={detectedSlug}
      collegeName={collegeDisplay}
      collegeLogo={collegeLogo}
      hideFooter={false}
    >
      <div className="college-scope relative flex-1 flex items-center justify-center py-10 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[var(--surface-page)] text-[var(--text-primary)]">
        {/* Subtle decorative retro background circles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full border-[12px] border-[var(--border-soft)] opacity-40 select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-1/4 h-96 w-96 rounded-full border-[16px] border-[var(--border-soft)] opacity-40 select-none"
        />

        <div className="relative z-10 w-full max-w-3xl mx-auto space-y-8">
          {/* Main Brutalist Card */}
          <div className="rounded-3xl border-2 sm:border-[3px] border-[var(--border-strong)] bg-[var(--surface-card)] p-6 sm:p-10 md:p-12 shadow-brutal-lg text-center relative overflow-hidden">
            {/* Top Badge Stamp */}
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)] shadow-brutal-xs">
              <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)] animate-pulse" />
              <span>HTTP 404 · Unexcused Absence</span>
            </div>

            {/* Giant Retro Numeral with Stamped Sticker */}
            <div className="relative my-4 sm:my-6 inline-block">
              <span className="font-campus font-black text-7xl sm:text-9xl md:text-[140px] leading-none tracking-tight text-[var(--text-primary)] select-none">
                404
              </span>
              <div className="absolute -top-2 -right-3 sm:-right-8 rotate-6 sm:rotate-12 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--accent-primary)] px-2.5 sm:px-3.5 py-1 text-[10px] sm:text-xs font-black uppercase tracking-wider text-white shadow-brutal-xs">
                Lost on Campus
              </div>
            </div>

            {/* Headline and Description */}
            <div className="space-y-3 max-w-xl mx-auto">
              <h1 className="font-campus text-2xl sm:text-3xl md:text-4xl font-bold uppercase tracking-tight text-[var(--text-primary)] leading-tight">
                This Page Took An Unexcused Absence.
              </h1>
              <p className="text-xs sm:text-sm font-medium leading-relaxed text-[var(--text-secondary)]">
                We checked every lecture hall, clubroom, and campus quad, but the page you are
                looking for could not be found. It may have been moved, rescheduled, or never
                existed in the {isCollege ? `${collegeDisplay} campus directory` : 'directory'}.
              </p>

              {/* Monospace Requested Route Display */}
              {pathname && (
                <div className="pt-1">
                  <span className="inline-block max-w-full truncate rounded-lg border border-[var(--border-soft)] bg-[var(--surface-tile)] px-3 py-1 font-mono text-[11px] sm:text-xs text-[var(--text-muted)]">
                    Requested URL: <span className="font-semibold text-[var(--text-primary)]">{pathname}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Primary Action Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <Link
                href={homeHref}
                className="w-full sm:w-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-strong)] px-7 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-brutal-sm hover:-translate-y-0.5 hover:shadow-brutal-md transition-all cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>{isCollege ? `${collegeDisplay} Home` : 'Platform Home'}</span>
              </Link>

              <button
                type="button"
                onClick={handleGoBack}
                className="w-full sm:w-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] px-6 py-3 text-sm font-bold uppercase tracking-wider text-[var(--text-primary)] shadow-brutal-xs hover:bg-[var(--surface-tile)] hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Go Back</span>
              </button>
            </div>
          </div>

          {/* Quick-Nav Helper Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Popular Campus Destinations
              </p>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-strong)]">
                <Sparkles className="h-3 w-3" />
                <span>Quick Navigation</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {quickLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="group block rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-brutal-xs hover:shadow-brutal-sm hover:-translate-y-0.5 transition-all text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] text-[var(--accent-strong)] group-hover:bg-[var(--accent-primary)] group-hover:text-white transition-colors">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full border border-[var(--border-soft)] bg-[var(--surface-tile)] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)]">
                        {item.badge}
                      </span>
                    </div>

                    <h3 className="font-display mt-3 text-base font-bold uppercase tracking-tight text-[var(--text-primary)] group-hover:text-[var(--accent-strong)] transition-colors">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default NotFoundView;
