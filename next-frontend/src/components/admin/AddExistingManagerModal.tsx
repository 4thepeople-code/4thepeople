'use client';

import React, { useState, useMemo } from 'react';
import { UserCheck, X, Search, Loader2 } from 'lucide-react';
import { useAllUsersQuery, useAddExistingManagerToClubMutation } from '@/lib/api/admin';

export interface AddExistingManagerModalProps {
  slug: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  clubId: string;
  existingManagerIds?: string[];
}

export function AddExistingManagerModal({
  slug,
  isOpen,
  onClose,
  onSuccess,
  clubId,
  existingManagerIds = [],
}: AddExistingManagerModalProps) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const { data: allUsers = [], isLoading: fetching } = useAllUsersQuery(slug, isOpen);
  const addManagerMutation = useAddExistingManagerToClubMutation(slug);

  const availableUsers = useMemo(() => {
    return allUsers
      .filter((u) => !existingManagerIds.includes(u.id))
      .sort((a, b) => {
        // Prioritize existing club managers and invited managers at the top
        const aIsManager =
          a.isManager ||
          a.isInvitedManager ||
          (a.memberships && a.memberships.some((m) => m.role === 'MANAGER'));
        const bIsManager =
          b.isManager ||
          b.isInvitedManager ||
          (b.memberships && b.memberships.some((m) => m.role === 'MANAGER'));
        if (aIsManager && !bIsManager) return -1;
        if (!aIsManager && bIsManager) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [allUsers, existingManagerIds]);

  // Prevent background scrolling while modal is open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredUsers = availableUsers.filter((u) => {
    const term = search.toLowerCase().trim();
    if (!term) return true;
    const clubNames = (u.managedClubs || []).map((c) => c.name.toLowerCase()).join(' ');
    return (
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      clubNames.includes(term)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedUserId) {
      setError('Please select a user to add as manager.');
      return;
    }

    try {
      await addManagerMutation.mutateAsync({ clubId, userId: selectedUserId });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } } };
      setError(errObj.response?.data?.message || 'Failed to assign manager to club.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans">
      <div
        className="fixed inset-0 bg-[#1C1B1F]/60 backdrop-blur-xs transition-opacity"
        onClick={addManagerMutation.isPending ? undefined : onClose}
      />

      <div className="relative w-full max-w-md md:max-w-xl max-h-[90dvh] sm:max-h-[92vh] flex flex-col bg-white dark:bg-[#1C1B1F] border border-[#E7E5E4] dark:border-[#2D2C30] rounded-t-2xl sm:rounded-lg shadow-2xl overflow-hidden z-10 animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200">
        {/* Mobile Pull Bar */}
        <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[#D8D7DC] dark:bg-[#4B4950]" />
        </div>

        <div className="px-4 py-3 sm:p-6 sm:pb-4 border-b border-[#E7E5E4] dark:border-[#2D2C30] shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 bg-[#EBF3ED] dark:bg-emerald-950/40 border border-[#D1E3D7] dark:border-emerald-900/60 text-[#2E5A44] dark:text-emerald-400 rounded-lg shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#1C1B1F] dark:text-[#F5F3EF] font-serif truncate">Add Existing Manager</h3>
              <p className="text-[11px] sm:text-xs text-[#6B6966] dark:text-[#A8A5A0] truncate">Assign an invited manager or registered user to this club</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={addManagerMutation.isPending}
            aria-label="Close"
            className="p-1 text-[#8E8B85] hover:text-[#1C1B1F] dark:hover:text-[#F5F3EF] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-3.5 sm:space-y-4">
            {error && (
              <div className="p-3 bg-[#FDF2F2] dark:bg-rose-950/40 border border-[#F3CECE] dark:border-rose-900/60 rounded text-xs text-[#8B3A3A] dark:text-rose-300">
                {error}
              </div>
            )}

            {fetching ? (
              <div className="py-8 flex flex-col items-center justify-center space-y-2">
                <Loader2 className="w-6 h-6 text-[#B08D57] animate-spin" />
                <p className="text-xs text-[#6B6966] dark:text-[#A8A5A0]">Loading available users and managers...</p>
              </div>
            ) : availableUsers.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#8E8B85]">
                No available users or managers to assign to this club.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#8E8B85] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by name, email, or managed clubs..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 sm:py-2 bg-white dark:bg-[#1C1B1F] border border-[#D8D7DC] dark:border-[#4B4950] focus:border-[#B08D57] rounded-lg text-[#1C1B1F] dark:text-[#F5F3EF] placeholder-[#A8A5A0] text-sm focus:outline-none transition-colors"
                  />
                </div>

                <div className="max-h-[38dvh] sm:max-h-64 overflow-y-auto border border-[#E7E5E4] dark:border-[#2D2C30] rounded-lg divide-y divide-[#F0EFEF] dark:divide-[#2D2C30]">
                  {filteredUsers.map((u) => {
                    const isSelected = selectedUserId === u.id;
                    return (
                      <div
                        key={u.id}
                        onClick={() => setSelectedUserId(u.id)}
                        className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#FAF9F7] dark:bg-[#252429] border-l-2 border-[#B08D57]'
                            : 'hover:bg-[#FAF9F7]/70 dark:hover:bg-[#252429]/50'
                        }`}
                      >
                        <div className="space-y-1 min-w-0 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-semibold text-[#1C1B1F] dark:text-[#F5F3EF]">{u.name}</p>

                            {u.isInvitedManager && !u.isActive && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                Pending Invite
                              </span>
                            )}

                            {u.managedClubs && u.managedClubs.length > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                Manages: {u.managedClubs.map((c) => c.name).join(', ')}
                              </span>
                            )}

                            {u.isActive && (!u.managedClubs || u.managedClubs.length === 0) && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] text-[#6B6966] dark:text-[#A8A5A0] bg-[#F2F0EC] dark:bg-[#252429]">
                                Active User
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#8E8B85] truncate">{u.email}</p>
                        </div>
                        <input
                          type="radio"
                          name="selectedManager"
                          checked={isSelected}
                          onChange={() => setSelectedUserId(u.id)}
                          className="accent-[#B08D57] shrink-0"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-6 pt-3 border-t border-[#E7E5E4] dark:border-[#2D2C30] bg-[#FAF9F7]/50 dark:bg-[#252429]/50 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={addManagerMutation.isPending}
              className="px-4 py-2 bg-[#F2F0EC] dark:bg-[#252429] hover:bg-[#E7E5E4] dark:hover:bg-[#2D2C30] text-[#38373A] dark:text-[#D4D1CB] text-xs font-medium rounded border border-[#E7E5E4] dark:border-[#2D2C30] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addManagerMutation.isPending || !selectedUserId}
              className="px-4 py-2 bg-[#B08D57] hover:bg-[#997847] text-white text-xs font-medium rounded transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {addManagerMutation.isPending && (
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              )}
              Assign Manager
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddExistingManagerModal;

