'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
  LayoutDashboard,
  User as UserIcon,
  Users,
  Building2,
  FolderGit2,
  FileSpreadsheet,
  UserPlus,
  LogOut,
  X,
  PlusCircle,
  Shield,
} from 'lucide-react';

export interface AdminSidebarProps {
  slug: string;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onOpenInviteManager: () => void;
}

export function AdminSidebar({
  slug,
  mobileOpen,
  setMobileOpen,
  onOpenInviteManager,
}: AdminSidebarProps) {
  const { user, logout } = useAuth();
  const { isDark } = useTheme();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const getCanonicalPath = (subPath: string) => {
    if (pathname.startsWith(`/college/${slug}`)) {
      return `/college/${slug}${subPath}`;
    }
    return subPath;
  };

  const navSections = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', path: getCanonicalPath('/admin'), end: true, icon: LayoutDashboard },
        { label: 'My Profile', path: getCanonicalPath('/admin/profile'), icon: UserIcon },
      ],
    },
    {
      title: 'Users & Students',
      items: [
        { label: 'All Users', path: getCanonicalPath('/admin/users'), icon: Users },
        { label: 'Club Managers', path: getCanonicalPath('/admin/users?tab=managers'), icon: Shield },
        { label: 'Student Roster', path: getCanonicalPath('/admin/roster'), icon: FileSpreadsheet },
      ],
    },
    {
      title: 'Clubs',
      items: [
        { label: 'All Clubs', path: getCanonicalPath('/admin/clubs'), end: true, icon: Building2 },
        { label: 'Create Club', path: getCanonicalPath('/admin/clubs/create'), icon: PlusCircle },
      ],
    },
    {
      title: 'Departments',
      items: [
        { label: 'All Departments', path: getCanonicalPath('/admin/departments'), icon: FolderGit2 },
      ],
    },
  ];

  const isItemActive = (itemPath: string, end?: boolean) => {
    const [itemBase, itemQuery] = itemPath.split('?');
    if (itemQuery) {
      const qParams = new URLSearchParams(itemQuery);
      const tab = qParams.get('tab');
      return pathname === itemBase && searchParams?.get('tab') === tab;
    }
    if (itemBase.endsWith('/admin/users')) {
      const currentTab = searchParams?.get('tab');
      return pathname === itemBase && (!currentTab || currentTab === 'all');
    }
    if (end) {
      return pathname === itemPath;
    }
    return pathname.startsWith(itemPath);
  };

  // Prevent background scrolling when mobile sidebar is open
  React.useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Panel */}
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:w-64 h-[100dvh] max-h-[100dvh] flex flex-col justify-between shrink-0 transition-transform duration-300 ease-in-out border-r ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${
          isDark
            ? 'bg-[#1C1B1F] text-[#F5F3EF] border-[#2D2C30]'
            : 'bg-white text-[#1C1B1F] border-[#E8E6DF] shadow-xs'
        }`}
      >
        {/* Pinned Header */}
        <div
          className={`h-14 sm:h-16 px-4 sm:px-5 flex items-center justify-between border-b shrink-0 ${
            isDark ? 'border-[#2D2C30]' : 'border-[#E8E6DF]'
          }`}
        >
          <div>
            <h1
              className={`text-sm sm:text-base font-semibold leading-tight font-serif tracking-tight ${
                isDark ? 'text-[#F5F3EF]' : 'text-[#1C1B1F]'
              }`}
            >
              Admin Portal
            </h1>
            <p className={`text-[10px] sm:text-[11px] font-sans ${isDark ? 'text-[#A8A5A0]' : 'text-[#64748B]'}`}>
              {slug.toUpperCase()} Campus
            </p>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className={`lg:hidden p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'text-[#A8A5A0] hover:text-[#F5F3EF] hover:bg-[#252429]' : 'text-[#64748B] hover:text-[#1C1B1F] hover:bg-[#F2F0EC]'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation - Independent scroll so footer is ALWAYS visible */}
        <nav className="flex-1 min-h-0 overflow-y-auto py-3 px-3 space-y-3 font-sans">
          {navSections.map((section) => (
            <div key={section.title} className="space-y-0.5">
              <p className={`px-2.5 py-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-[#8E8B85]' : 'text-[#827F79]'}`}>
                {section.title}
              </p>
              {section.items.map((item) => {
                const active = isItemActive(item.path, item.end);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm transition-colors border-l-2 rounded-r-md ${
                      active
                        ? isDark
                          ? 'border-[#B08D57] text-[#F5F3EF] font-semibold bg-[#252429]/60'
                          : 'border-[#B08D57] text-[#1C1B1F] font-semibold bg-[#F5F3EF]'
                        : isDark
                        ? 'border-transparent text-[#C5C2BC] hover:text-[#F5F3EF] hover:bg-[#252429]/30'
                        : 'border-transparent text-[#64748B] hover:text-[#1C1B1F] hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-[#B08D57]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}

          {/* Quick Invite Manager Button */}
          <div className="space-y-0.5 pt-1">
            <p className={`px-2.5 py-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-[#8E8B85]' : 'text-[#827F79]'}`}>
              Quick Action
            </p>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenInviteManager();
              }}
              className={`w-full text-left px-3 py-2 text-xs sm:text-sm border-l-2 border-transparent rounded-r-md transition-colors flex items-center gap-2.5 cursor-pointer ${
                isDark
                  ? 'text-[#C5C2BC] hover:text-[#F5F3EF] hover:bg-[#252429]/30'
                  : 'text-[#64748B] hover:text-[#1C1B1F] hover:bg-[#FAF9F5]'
              }`}
            >
              <UserPlus className="w-4 h-4 text-[#B08D57]" />
              <span>Invite Manager</span>
            </button>
          </div>
        </nav>

        {/* Pinned User Info & Logout - ALWAYS visible at the bottom of viewport without scrolling */}
        <div
          className={`shrink-0 p-3 sm:p-4 border-t space-y-2.5 font-sans bg-inherit ${
            isDark ? 'border-[#2D2C30]' : 'border-[#E8E6DF]'
          }`}
        >
          {user && (
            <div
              className={`px-3 py-2 rounded-lg border flex items-center gap-2.5 ${
                isDark ? 'bg-[#252429] border-[#2D2C30]' : 'bg-[#FAF9F5] border-[#E8E6DF]'
              }`}
            >
              {user.avatar?.url ? (
                <img
                  src={user.avatar.url}
                  alt=""
                  className="w-7 h-7 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#B08D57] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.name || 'Admin').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-semibold truncate ${isDark ? 'text-[#F5F3EF]' : 'text-[#1C1B1F]'}`}>
                  {user.name || 'College Admin'}
                </p>
                <p className={`text-[10px] truncate ${isDark ? 'text-[#A8A5A0]' : 'text-[#64748B]'}`}>
                  {user.email}
                </p>
              </div>
            </div>
          )}

          <button
            onClick={() => void logout()}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              isDark
                ? 'bg-[#252429] hover:bg-[#2D2C30] text-rose-300 hover:text-rose-200 border-[#2D2C30]'
                : 'bg-[#FAF9F5] hover:bg-[#F0EEE6] text-rose-700 hover:text-rose-800 border-[#E8E6DF]'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;

