'use client';

import React, { useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Search,
  User as UserIcon,
  Trash2,
  Eye,
  RefreshCw,
  AlertCircle,
  Shield,
  GraduationCap,
  Users,
  Building2,
  Mail,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import {
  useAllUsersQuery,
  useRequestUserDeletionCodeMutation,
  useDeleteUserMutation,
  useResendInviteMutation,
} from '@/lib/api/admin';
import type { User } from '@/types/models';
import AdminLayout from '@/components/admin/AdminLayout';
import DataTable, { type Column } from '@/components/admin/DataTable';
import LoadingSpinner from '@/components/admin/LoadingSpinner';
import EmptyState from '@/components/admin/EmptyState';
import DeleteOtpModal from '@/components/admin/DeleteOtpModal';
import InviteManagerModal from '@/components/admin/InviteManagerModal';
import StatCard from '@/components/admin/StatCard';

export interface CollegeAdminUsersClientProps {
  slug: string;
}

type TabType = 'all' | 'managers' | 'students' | 'admins';

export function CollegeAdminUsersClient({ slug }: CollegeAdminUsersClientProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab');
  const initialTab: TabType =
    tabParam === 'managers'
      ? 'managers'
      : tabParam === 'students'
      ? 'students'
      : tabParam === 'admins'
      ? 'admins'
      : 'all';

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [search, setSearch] = useState('');
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [resendingUserId, setResendingUserId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const getCanonicalPath = (subPath: string) => {
    if (pathname.startsWith(`/college/${slug}`)) {
      return `/college/${slug}${subPath}`;
    }
    return subPath;
  };

  const { data: users = [], isLoading, isError, refetch } = useAllUsersQuery(slug);
  const requestCodeMutation = useRequestUserDeletionCodeMutation();
  const deleteUserMutation = useDeleteUserMutation(slug);
  const resendInviteMutation = useResendInviteMutation();

  const handleRequestDeletionCode = useCallback(async () => {
    if (!userToDelete?.id) return;
    return await requestCodeMutation.mutateAsync(userToDelete.id);
  }, [userToDelete, requestCodeMutation]);

  const handleConfirmUserDelete = useCallback(
    async (code: string) => {
      if (!userToDelete?.id) return;
      return await deleteUserMutation.mutateAsync({ userId: userToDelete.id, code });
    },
    [userToDelete, deleteUserMutation]
  );

  const handleResendInvite = async (userId: string) => {
    try {
      setResendingUserId(userId);
      setActionNotice(null);
      await resendInviteMutation.mutateAsync(userId);
      setActionNotice('Invitation email successfully resent to the manager.');
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } } };
      alert(errObj.response?.data?.message || 'Failed to resend invitation email.');
    } finally {
      setResendingUserId(null);
    }
  };

  const isAdmin = useCallback((u: User) => {
    // User classification helpers (Strict partitioning: Admins > Managers > Students)
    return u.role === 'COLLEGE_ADMIN' || u.role === 'ADMIN';
  }, []);

  const isManager = useCallback(
    (u: User) => {
      // Non-admin accounts holding manager roles, invitations, or memberships
      return (
        !isAdmin(u) &&
        (Boolean(u.isManager) ||
          Boolean(u.isInvitedManager) ||
          Boolean(u.memberships && u.memberships.some((m) => m.role === 'MANAGER')))
      );
    },
    [isAdmin]
  );

  const isStudent = useCallback(
    (u: User) => {
      return !isAdmin(u) && !isManager(u);
    },
    [isAdmin, isManager]
  );

  const managersList = useMemo(() => users.filter(isManager), [users, isManager]);
  const studentsList = useMemo(() => users.filter(isStudent), [users, isStudent]);
  const adminsList = useMemo(() => users.filter(isAdmin), [users, isAdmin]);

  const currentTabUsers = useMemo(() => {
    if (activeTab === 'managers') return managersList;
    if (activeTab === 'students') return studentsList;
    if (activeTab === 'admins') return adminsList;
    return users;
  }, [activeTab, users, managersList, studentsList, adminsList]);

  const filteredUsers = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return currentTabUsers;
    return currentTabUsers.filter((u) => {
      const clubNames = (u.managedClubs || []).map((c) => c.name.toLowerCase()).join(' ');
      return (
        (u.name && u.name.toLowerCase().includes(term)) ||
        (u.email && u.email.toLowerCase().includes(term)) ||
        (u.rollNumber && u.rollNumber.toLowerCase().includes(term)) ||
        (u.department?.shortCode && u.department.shortCode.toLowerCase().includes(term)) ||
        clubNames.includes(term)
      );
    });
  }, [currentTabUsers, search]);

  // Column definitions tailored to active view
  const managerColumns: Column<User>[] = [
    {
      header: 'Manager Name',
      render: (u: User) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#FAF9F7] dark:bg-[#252429] border border-[#E7E5E4] dark:border-[#2D2C30] text-[#B08D57] flex items-center justify-center font-serif text-xs font-semibold shrink-0">
            {u.name?.charAt(0).toUpperCase() || 'M'}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[#1C1B1F] dark:text-[#F5F3EF] text-xs sm:text-sm truncate">
              {u.name}
            </p>
            <p className="text-xs text-[#8E8B85] truncate font-normal">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: 'Assigned Clubs',
      render: (u: User) => {
        const clubs = u.managedClubs || [];
        if (clubs.length === 0) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20">
              Unassigned (General Manager)
            </span>
          );
        }
        return (
          <div className="flex flex-wrap gap-1.5 max-w-xs">
            {clubs.map((c) => (
              <Link
                key={c.id}
                href={getCanonicalPath(`/admin/clubs/${c.id}`)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EBF3ED] dark:bg-emerald-950/40 text-[#2E5A44] dark:text-emerald-300 border border-[#D1E3D7] dark:border-emerald-900/60 hover:opacity-85 transition-opacity"
                title={`Manage ${c.name}`}
              >
                <Building2 className="w-3 h-3 shrink-0" />
                <span className="truncate max-w-[120px]">{c.name}</span>
              </Link>
            ))}
          </div>
        );
      },
    },
    {
      header: 'Account Status',
      render: (u: User) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            u.isActive
              ? 'bg-[#EBF3ED] dark:bg-emerald-950/40 text-[#2E5A44] dark:text-emerald-300 border border-[#D1E3D7] dark:border-emerald-900/60'
              : 'bg-[#FAF4E8] dark:bg-amber-950/40 text-[#8A6421] dark:text-amber-300 border border-[#EEDFA8] dark:border-amber-900/60'
          }`}
        >
          {u.isActive ? 'Active Manager' : 'Pending Invite'}
        </span>
      ),
    },
    {
      header: 'Date Added',
      render: (u: User) => (
        <span className="text-xs text-[#6B6966] dark:text-[#A8A5A0]">
          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
        </span>
      ),
    },
    {
      header: 'Actions',
      align: 'right',
      render: (u: User) => (
        <div className="flex items-center justify-end gap-1.5">
          {!u.isActive && (
            <button
              onClick={() => handleResendInvite(u.id)}
              disabled={resendingUserId === u.id}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#B08D57] hover:bg-[#FAF9F7] dark:hover:bg-[#252429] rounded border border-[#E7E5E4] dark:border-[#2D2C30] transition-colors cursor-pointer disabled:opacity-50"
              title="Resend invitation email to manager"
            >
              <Mail className="w-3 h-3" />
              <span>{resendingUserId === u.id ? 'Sending…' : 'Resend Invite'}</span>
            </button>
          )}
          <Link
            href={getCanonicalPath(`/admin/users/${u.id}`)}
            className="p-1.5 text-[#6B6966] dark:text-[#A8A5A0] hover:text-[#1C1B1F] dark:hover:text-[#F5F3EF] hover:bg-[#FAF9F7] dark:hover:bg-[#252429] rounded transition-colors"
            title="View Manager Details"
          >
            <Eye className="w-4 h-4" />
          </Link>
          <button
            onClick={() => setUserToDelete(u)}
            className="p-1.5 text-[#8B3A3A] dark:text-rose-400 hover:bg-[#FDF2F2] dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
            title="Delete Manager"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const studentColumns: Column<User>[] = [
    {
      header: 'Student Name',
      render: (u: User) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#FAF9F7] dark:bg-[#252429] border border-[#E7E5E4] dark:border-[#2D2C30] text-[#B08D57] flex items-center justify-center font-serif text-xs font-semibold shrink-0">
            {u.name?.charAt(0).toUpperCase() || 'S'}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[#1C1B1F] dark:text-[#F5F3EF] text-xs sm:text-sm truncate">
              {u.name}
            </p>
            <p className="text-xs text-[#8E8B85] truncate font-normal">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: 'Roll Number',
      render: (u: User) => (
        <span className="font-mono text-xs font-semibold text-[#1C1B1F] dark:text-[#F5F3EF]">
          {u.rollNumber || 'N/A'}
        </span>
      ),
    },
    {
      header: 'Department',
      render: (u: User) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[#F2F0EC] dark:bg-[#252429] text-[#38373A] dark:text-[#D4D1CB]">
          {u.department?.shortCode || u.department?.name || 'General'}
        </span>
      ),
    },
    {
      header: 'Status',
      render: (u: User) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            u.isActive
              ? 'bg-[#EBF3ED] dark:bg-emerald-950/40 text-[#2E5A44] dark:text-emerald-300 border border-[#D1E3D7] dark:border-emerald-900/60'
              : 'bg-[#FAF4E8] dark:bg-amber-950/40 text-[#8A6421] dark:text-amber-300 border border-[#EEDFA8] dark:border-amber-900/60'
          }`}
        >
          {u.isActive ? 'Active' : 'Pending Activation'}
        </span>
      ),
    },
    {
      header: 'Created Date',
      render: (u: User) => (
        <span className="text-xs text-[#6B6966] dark:text-[#A8A5A0]">
          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
        </span>
      ),
    },
    {
      header: 'Actions',
      align: 'right',
      render: (u: User) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={getCanonicalPath(`/admin/users/${u.id}`)}
            className="p-1.5 text-[#6B6966] dark:text-[#A8A5A0] hover:text-[#1C1B1F] dark:hover:text-[#F5F3EF] hover:bg-[#FAF9F7] dark:hover:bg-[#252429] rounded transition-colors"
            title="View Student Details"
          >
            <Eye className="w-4 h-4" />
          </Link>
          <button
            onClick={() => setUserToDelete(u)}
            className="p-1.5 text-[#8B3A3A] dark:text-rose-400 hover:bg-[#FDF2F2] dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
            title="Delete Student Account"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const allColumns: Column<User>[] = [
    {
      header: 'User Name',
      render: (u: User) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#FAF9F7] dark:bg-[#252429] border border-[#E7E5E4] dark:border-[#2D2C30] text-[#B08D57] flex items-center justify-center font-serif text-xs font-semibold shrink-0">
            {u.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[#1C1B1F] dark:text-[#F5F3EF] text-xs sm:text-sm truncate">
              {u.name}
            </p>
            <p className="text-xs text-[#8E8B85] truncate font-normal">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: 'Account Type',
      render: (u: User) => {
        if (isAdmin(u)) {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20">
              <Shield className="w-3 h-3" />
              College Admin
            </span>
          );
        }
        if (isManager(u)) {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EBF3ED] dark:bg-emerald-950/40 text-[#2E5A44] dark:text-emerald-300 border border-[#D1E3D7] dark:border-emerald-900/60">
              <Shield className="w-3 h-3 text-[#B08D57]" />
              Club Manager
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F2F0EC] dark:bg-[#252429] text-[#38373A] dark:text-[#D4D1CB] border border-[#E7E5E4] dark:border-[#2D2C30]">
            <GraduationCap className="w-3 h-3" />
            Student
          </span>
        );
      },
    },
    {
      header: 'Assigned Role / Roll No',
      render: (u: User) => {
        if (isAdmin(u)) {
          const clubs = u.managedClubs || [];
          if (clubs.length > 0) {
            return (
              <span className="text-xs text-purple-700 dark:text-purple-300 font-medium">
                Administrator ({clubs.length} {clubs.length === 1 ? 'Club' : 'Clubs'})
              </span>
            );
          }
          return <span className="text-xs text-purple-700 dark:text-purple-300 font-medium">Administrator</span>;
        }
        if (isManager(u)) {
          const clubs = u.managedClubs || [];
          if (clubs.length === 0) {
            return <span className="text-xs text-[#8E8B85]">Invited Manager</span>;
          }
          return (
            <span className="text-xs text-[#2E5A44] dark:text-emerald-400 font-medium truncate max-w-[150px] block">
              {clubs.map((c) => c.name).join(', ')}
            </span>
          );
        }
        if (u.rollNumber) {
          return <span className="font-mono text-xs font-semibold text-[#1C1B1F] dark:text-[#F5F3EF]">{u.rollNumber}</span>;
        }
        return <span className="text-xs text-[#8E8B85]">—</span>;
      },
    },
    {
      header: 'Status',
      render: (u: User) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            u.isActive
              ? 'bg-[#EBF3ED] dark:bg-emerald-950/40 text-[#2E5A44] dark:text-emerald-300 border border-[#D1E3D7] dark:border-emerald-900/60'
              : 'bg-[#FAF4E8] dark:bg-amber-950/40 text-[#8A6421] dark:text-amber-300 border border-[#EEDFA8] dark:border-amber-900/60'
          }`}
        >
          {u.isActive ? 'Active' : isManager(u) ? 'Pending Invite' : 'Pending Activation'}
        </span>
      ),
    },
    {
      header: 'Created Date',
      render: (u: User) => (
        <span className="text-xs text-[#6B6966] dark:text-[#A8A5A0]">
          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
        </span>
      ),
    },
    {
      header: 'Actions',
      align: 'right',
      render: (u: User) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={getCanonicalPath(`/admin/users/${u.id}`)}
            className="p-1.5 text-[#6B6966] dark:text-[#A8A5A0] hover:text-[#1C1B1F] dark:hover:text-[#F5F3EF] hover:bg-[#FAF9F7] dark:hover:bg-[#252429] rounded transition-colors"
            title="View User Details"
          >
            <Eye className="w-4 h-4" />
          </Link>
          <button
            onClick={() => setUserToDelete(u)}
            className="p-1.5 text-[#8B3A3A] dark:text-rose-400 hover:bg-[#FDF2F2] dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
            title="Delete User"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const activeColumns =
    activeTab === 'managers'
      ? managerColumns
      : activeTab === 'students'
      ? studentColumns
      : allColumns;

  return (
    <AdminLayout slug={slug}>
      <div className="space-y-6 font-sans">
        {/* Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif text-[#1C1B1F] dark:text-[#F5F3EF] tracking-tight">
              {activeTab === 'managers'
                ? 'Club Managers'
                : activeTab === 'students'
                ? 'Students & Users'
                : activeTab === 'admins'
                ? 'College Administrators'
                : 'User Management'}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B6966] dark:text-[#A8A5A0]">
              {activeTab === 'managers'
                ? 'Manage club managers, view assigned clubs, and monitor invitation activations.'
                : activeTab === 'students'
                ? 'View registered students, roll numbers, departments, and activation statuses.'
                : 'Complete registry of registered accounts, club managers, and administrators.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setInviteModalOpen(true)}
              className="px-3.5 py-1.5 bg-[#B08D57] hover:bg-[#997847] text-white text-xs font-medium rounded transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invite Manager</span>
            </button>

            <button
              onClick={() => void refetch()}
              className="px-3.5 py-1.5 bg-[#F2F0EC] dark:bg-[#252429] hover:bg-[#E7E5E4] dark:hover:bg-[#2D2C30] text-[#38373A] dark:text-[#D4D1CB] text-xs font-medium rounded border border-[#E7E5E4] dark:border-[#2D2C30] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#6B6966] dark:text-[#A8A5A0]" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Action Notice Toast */}
        {actionNotice && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            onClick={() => setActiveTab('all')}
            className={`cursor-pointer transition-transform hover:-translate-y-0.5 rounded-lg ${
              activeTab === 'all' ? 'ring-2 ring-[#B08D57]' : ''
            }`}
          >
            <StatCard
              title="All Accounts"
              value={users.length}
              icon={Users}
              description="Total registered accounts"
            />
          </div>

          <div
            onClick={() => setActiveTab('managers')}
            className={`cursor-pointer transition-transform hover:-translate-y-0.5 rounded-lg ${
              activeTab === 'managers' ? 'ring-2 ring-[#B08D57]' : ''
            }`}
          >
            <StatCard
              title="Club Managers"
              value={managersList.length}
              icon={Shield}
              description="Assigned & invited managers"
            />
          </div>

          <div
            onClick={() => setActiveTab('students')}
            className={`cursor-pointer transition-transform hover:-translate-y-0.5 rounded-lg ${
              activeTab === 'students' ? 'ring-2 ring-[#B08D57]' : ''
            }`}
          >
            <StatCard
              title="Students / Users"
              value={studentsList.length}
              icon={GraduationCap}
              description="Student participant accounts"
            />
          </div>

          <div
            onClick={() => setActiveTab('admins')}
            className={`cursor-pointer transition-transform hover:-translate-y-0.5 rounded-lg ${
              activeTab === 'admins' ? 'ring-2 ring-[#B08D57]' : ''
            }`}
          >
            <StatCard
              title="College Admins"
              value={adminsList.length}
              icon={UserIcon}
              description="Administrator accounts"
            />
          </div>
        </div>

        {/* View Tabs & Search Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E7E5E4] dark:border-[#2D2C30] pb-3">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[#1C1B1F] dark:bg-[#F5F3EF] text-white dark:text-[#1C1B1F]'
                  : 'bg-[#F2F0EC] dark:bg-[#252429] text-[#6B6966] dark:text-[#A8A5A0] hover:bg-[#E7E5E4] dark:hover:bg-[#2D2C30]'
              }`}
            >
              All Users ({users.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('managers')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'managers'
                  ? 'bg-[#1C1B1F] dark:bg-[#F5F3EF] text-white dark:text-[#1C1B1F]'
                  : 'bg-[#F2F0EC] dark:bg-[#252429] text-[#6B6966] dark:text-[#A8A5A0] hover:bg-[#E7E5E4] dark:hover:bg-[#2D2C30]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-[#B08D57]" />
              <span>Managers ({managersList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-[#1C1B1F] dark:bg-[#F5F3EF] text-white dark:text-[#1C1B1F]'
                  : 'bg-[#F2F0EC] dark:bg-[#252429] text-[#6B6966] dark:text-[#A8A5A0] hover:bg-[#E7E5E4] dark:hover:bg-[#2D2C30]'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Students / Users ({studentsList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admins')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'admins'
                  ? 'bg-[#1C1B1F] dark:bg-[#F5F3EF] text-white dark:text-[#1C1B1F]'
                  : 'bg-[#F2F0EC] dark:bg-[#252429] text-[#6B6966] dark:text-[#A8A5A0] hover:bg-[#E7E5E4] dark:hover:bg-[#2D2C30]'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Admins ({adminsList.length})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#8E8B85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                activeTab === 'managers'
                  ? 'Search by manager or club name…'
                  : activeTab === 'students'
                  ? 'Search by student, email or roll no…'
                  : 'Search by name, email, roll no, or role…'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 bg-white dark:bg-[#1C1B1F] border border-[#D8D7DC] dark:border-[#4B4950] rounded text-[#1C1B1F] dark:text-[#F5F3EF] text-xs placeholder-[#A8A5A0] focus:outline-none focus:border-[#B08D57] transition-colors"
            />
          </div>
        </div>

        {isError && (
          <div className="p-4 bg-[#FDF2F2] dark:bg-rose-950/40 border border-[#F3CECE] dark:border-rose-900/60 text-[#8B3A3A] dark:text-rose-300 rounded text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>Unable to load users. Please check your connection and try again.</span>
            </div>
            <button
              onClick={() => void refetch()}
              className="px-3 py-1 bg-[#F9E2E2] dark:bg-rose-900/40 hover:bg-[#F3CECE] rounded text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Content Table / Empty States */}
        {isLoading ? (
          <LoadingSpinner fullScreen label="Loading user accounts..." />
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={activeTab === 'managers' ? Shield : activeTab === 'students' ? GraduationCap : UserIcon}
            title={
              activeTab === 'managers'
                ? 'No club managers found'
                : activeTab === 'students'
                ? 'No students found'
                : 'No users found'
            }
            description={
              search
                ? `No accounts matching "${search}".`
                : activeTab === 'managers'
                ? 'No managers have been assigned to clubs yet. Use the Invite Manager button to invite one.'
                : 'There are currently no registered users in this category.'
            }
          />
        ) : (
          <DataTable<User> columns={activeColumns} data={filteredUsers} keyField="id" />
        )}

        {/* Invite Manager Modal */}
        <InviteManagerModal
          slug={slug}
          isOpen={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          onSuccess={() => {
            void refetch();
            setActionNotice('Manager invitation sent successfully.');
            setTimeout(() => setActionNotice(null), 4000);
          }}
        />

        {/* Two-Step OTP Delete User Modal */}
        <DeleteOtpModal
          isOpen={!!userToDelete}
          onClose={() => setUserToDelete(null)}
          onRequestCode={handleRequestDeletionCode}
          onConfirm={handleConfirmUserDelete}
          title="Delete User Account"
          itemName={userToDelete ? `${userToDelete.name} (${userToDelete.email})` : ''}
          warningText="This action cannot be undone. All user data, student activation links, and club memberships will be permanently removed."
          confirmText="Confirm Delete User"
          onSuccess={() => {
            setUserToDelete(null);
            void refetch();
          }}
        />
      </div>
    </AdminLayout>
  );
}

export default CollegeAdminUsersClient;
