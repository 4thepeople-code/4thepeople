'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import PlatformAdminLayout from '@/components/platform/PlatformAdminLayout';
import PlatformAdminsTab from '@/components/platform/PlatformAdminsTab';
import PlatformCollegesTab from '@/components/platform/PlatformCollegesTab';
import { usePlatformCollegesQuery, usePlatformAdminsQuery } from '@/lib/api/platform';
import {
  Shield,
  Building2,
  Users,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Plus,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export function PlatformAdminDashboardClient() {
  const { user, refreshSession } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshSuccess, setRefreshSuccess] = useState(false);

  // Fetch live counts for colleges and admins
  const { data: colleges = [], isLoading: collegesLoading, refetch: refetchColleges } = usePlatformCollegesQuery();
  const { data: admins = [], isLoading: adminsLoading, refetch: refetchAdmins } = usePlatformAdminsQuery();

  const handleManualRefresh = async () => {
    try {
      setIsRefreshing(true);
      await Promise.all([refreshSession(), refetchColleges(), refetchAdmins()]);
      setRefreshSuccess(true);
      setTimeout(() => setRefreshSuccess(false), 3000);
    } finally {
      setIsRefreshing(false);
    }
  };

  const activeCollegesCount = colleges.filter((c) => c.isActive).length;

  return (
    <PlatformAdminLayout activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Tab 1: Platform Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6 sm:space-y-8">
          {/* Welcome Banner */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 shadow-xs relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--primary)]/20 bg-[var(--primary-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Super-Administrator Portal</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)]">
                  Command Center
                </h1>
                <p className="text-xs sm:text-sm text-[var(--ink-soft)] max-w-2xl leading-relaxed">
                  Welcome back, <strong className="text-[var(--ink)]">{user?.name || user?.email}</strong>.
                  Manage participating institutions, super-administrator accounts, and collegiate platform settings.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-strong)] text-[var(--on-primary)] text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>{isRefreshing ? 'Refreshing...' : 'Refresh Data'}</span>
                </button>
              </div>
            </div>

            {refreshSuccess && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Platform data and session successfully updated.</span>
              </div>
            )}
          </div>

          {/* Clean Metric Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Card 1: Registered Institutions */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs hover:shadow-sm transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ink-soft)] uppercase tracking-wider">
                  Institutions
                </span>
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <span className="font-display text-3xl font-extrabold text-[var(--ink)]">
                  {collegesLoading ? '…' : colleges.length}
                </span>
                <p className="text-xs text-[var(--ink-soft)] mt-1">
                  {activeCollegesCount} active {activeCollegesCount === 1 ? 'campus' : 'campuses'}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--line)] flex items-center justify-between text-xs font-semibold text-[var(--primary)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('colleges')}
                  className="hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Manage Institutions</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Card 2: Super-Administrators */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs hover:shadow-sm transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ink-soft)] uppercase tracking-wider">
                  Super-Admins
                </span>
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <span className="font-display text-3xl font-extrabold text-[var(--ink)]">
                  {adminsLoading ? '…' : admins.length}
                </span>
                <p className="text-xs text-[var(--ink-soft)] mt-1">
                  Authorized platform administrators
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--line)] flex items-center justify-between text-xs font-semibold text-[var(--primary)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('admins')}
                  className="hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Manage Admins</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Card 3: Platform Status */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs hover:shadow-sm transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ink-soft)] uppercase tracking-wider">
                  Platform Status
                </span>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-display text-2xl font-extrabold text-[var(--ink)]">
                    Operational
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-soft)] mt-1">
                  All platform services active
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--line)] text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <span>Healthy · Ready for operations</span>
              </div>
            </div>
          </div>

          {/* Two-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Onboarded Institutions List */}
            <div className="lg:col-span-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-xs">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                    Onboarded Institutions
                  </h2>
                  <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                    Colleges and universities currently on the 4thepeople platform.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('colleges')}
                  className="text-xs font-bold text-[var(--primary)] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All ({colleges.length})</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {collegesLoading ? (
                <div className="py-8 text-center text-xs text-[var(--ink-soft)]">
                  Loading institutions...
                </div>
              ) : colleges.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--ink-soft)]">
                  No institutions onboarded yet. Click below to add one.
                </div>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {colleges.slice(0, 5).map((col) => (
                    <div
                      key={col.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start space-x-3">
                        <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0 mt-0.5">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="text-sm font-semibold text-[var(--ink)]">
                              {col.name}
                            </h3>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full border ${
                                col.isActive
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                              }`}
                            >
                              {col.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-soft)] mt-1 font-mono">
                            <span>Slug: <strong>{col.slug}</strong></span>
                            {col.officialEmail && (
                              <>
                                <span>&bull;</span>
                                <span>{col.officialEmail}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Link
                          href={`/college/${col.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--primary-soft)]/50 text-xs font-semibold text-[var(--ink)] transition-colors"
                        >
                          <span>Campus Portal</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right 1 Col: Quick Actions */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-xs space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  Quick Actions
                </h2>
                <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                  Frequently accessed platform operations.
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('colleges')}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--primary-soft)]/50 hover:border-[var(--primary)] text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--ink)] group-hover:text-[var(--primary)] transition-colors">
                        Manage Institutions
                      </p>
                      <p className="text-[11px] text-[var(--ink-soft)]">
                        Add colleges, configure portals & payment
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--ink-soft)] group-hover:text-[var(--primary)] group-hover:translate-x-0.5 transition-all" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('admins')}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--primary-soft)]/50 hover:border-[var(--primary)] text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--ink)] group-hover:text-[var(--primary)] transition-colors">
                        Manage Super-Admins
                      </p>
                      <p className="text-[11px] text-[var(--ink-soft)]">
                        Add administrators & manage access
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--ink-soft)] group-hover:text-[var(--primary)] group-hover:translate-x-0.5 transition-all" />
                </button>

                <Link
                  href="/"
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--primary-soft)]/50 hover:border-[var(--primary)] text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <ExternalLink className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--ink)] group-hover:text-[var(--primary)] transition-colors">
                        Public Directory
                      </p>
                      <p className="text-[11px] text-[var(--ink-soft)]">
                        View public student directory
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--ink-soft)] group-hover:text-[var(--primary)] group-hover:translate-x-0.5 transition-all" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Super-Administrators Management */}
      {activeTab === 'admins' && <PlatformAdminsTab />}

      {/* Tab 3: Institutions & College Management */}
      {activeTab === 'colleges' && <PlatformCollegesTab />}
    </PlatformAdminLayout>
  );
}

export default PlatformAdminDashboardClient;
