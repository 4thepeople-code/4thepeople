'use client';

import React from 'react';
import Link from 'next/link';
import { GraduationCap, Building2, ShieldCheck } from 'lucide-react';

export interface CollegeAuthRoleTabsProps {
  slug: string;
  activeRole: 'student' | 'manager' | 'admin';
  returnUrl?: string;
}

export function CollegeAuthRoleTabs({ slug, activeRole, returnUrl }: CollegeAuthRoleTabsProps) {
  const buildUrl = (path: string) => {
    if (!returnUrl) return path;
    return `${path}?returnUrl=${encodeURIComponent(returnUrl)}`;
  };

  const tabs = [
    {
      id: 'student',
      label: 'Student',
      shortLabel: 'Student',
      href: buildUrl(`/college/${slug}/login`),
      icon: GraduationCap,
    },
    {
      id: 'manager',
      label: 'Manager',
      shortLabel: 'Manager',
      href: buildUrl(`/college/${slug}/login/manager`),
      icon: Building2,
    },
    {
      id: 'admin',
      label: 'College Admin',
      shortLabel: 'Admin',
      href: buildUrl(`/college/${slug}/login/admin`),
      icon: ShieldCheck,
    },
  ] as const;

  return (
    <div
      role="tablist"
      aria-label="Campus Login Role Switcher"
      className="grid grid-cols-3 gap-1 sm:gap-2 p-1 sm:p-1.5 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--surface-tile)] shadow-brutal-xs w-full"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeRole === tab.id;

        return (
          <Link
            key={tab.id}
            href={tab.href}
            role="tab"
            aria-selected={isActive}
            className={`flex items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap min-h-[40px] ${
              isActive
                ? 'border-2 border-[var(--border-strong)] bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-brutal-xs pointer-events-none'
                : 'border-2 border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="sm:hidden truncate">{tab.shortLabel}</span>
            <span className="hidden sm:inline truncate">{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export default CollegeAuthRoleTabs;
