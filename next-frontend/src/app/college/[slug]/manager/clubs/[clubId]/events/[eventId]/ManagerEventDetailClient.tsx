'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queryKeys';
import { useClubEvent } from '@/lib/api/events';
import {
  useUpdateClubEventMutation,
  useCancelClubEventMutation,
  useDeleteClubEventMutation,
  useAllEventAttendeesQuery,
  uploadEventCover,
  deleteEventCover,
  uploadEventGallery,
  deleteEventGalleryImage,
  uploadWinnerPhoto,
  deleteWinnerPhoto,
} from '@/lib/api/manager';
import { apiClient } from '@/lib/api/axios';
import ManagerLayout from '@/components/manager/ManagerLayout';
import { EventHero } from '@/components/manager/EventHero';
import { EventCertificatesSection } from '@/components/manager/certificates/EventCertificatesSection';
import { Modal } from '@/components/common/Modal';
import { DateTimePicker } from '@/components/common/DateTimePicker';
import type { EventVisibility, EventWinner } from '@/types/models';
import {
  ArrowLeft,
  Calendar,
  Upload,
  Trash2,
  Ban,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  Image as ImageIcon,
  Plus,
  ExternalLink,
  Users,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Globe,
  Building2,
  Search,
  X,
  ChevronDown,
  RefreshCw,
  Trophy,
  Medal,
  Award,
  Sparkles,
  Link2,
  Camera,
  Edit3,
  ClipboardPaste,
} from 'lucide-react';

export interface ManagerEventDetailClientProps {
  slug: string;
  clubId: string;
  eventId: string;
}

const formatDateForInput = (dateStr?: string | null) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function ManagerEventDetailClient({
  slug,
  clubId,
  eventId,
}: ManagerEventDetailClientProps) {
  const router = useRouter();
  const { isDark } = useTheme();
  const queryClient = useQueryClient();

  const getPath = (subPath: string) => `/college/${slug}${subPath}`;

  // State: Pagination, Search & Filter for Attendees
  const ATTENDEES_PAGE_SIZE = 10;
  const [attendeePage, setAttendeePage] = useState(1);
  const [participantTypeFilter, setParticipantTypeFilter] = useState<'ALL' | 'STUDENT' | 'EXTERNAL'>('ALL');
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [expandedAttendeeId, setExpandedAttendeeId] = useState<string | null>(null);
  const [expandedDesktopTeamIds, setExpandedDesktopTeamIds] = useState<Record<string, boolean>>({});
  const [isExporting, setIsExporting] = useState(false);
  const attendeesTopRef = React.useRef<HTMLDivElement | null>(null);
  const shouldScrollAttendeesOnPageChange = React.useRef(false);

  const toggleDesktopTeamRow = (id: string) => {
    setExpandedDesktopTeamIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  React.useEffect(() => {
    if (!shouldScrollAttendeesOnPageChange.current) return;
    shouldScrollAttendeesOnPageChange.current = false;
    attendeesTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [attendeePage]);

  // Queries
  const {
    data: event,
    isLoading: loading,
    isError,
    refetch: refetchEvent,
  } = useClubEvent(slug, clubId, eventId);

  const {
    data: attendeesData,
    isLoading: attendeesLoading,
    isFetching: attendeesFetching,
    isError: attendeesError,
    refetch: refetchAttendees,
  } = useAllEventAttendeesQuery(
    slug,
    clubId,
    eventId,
    participantTypeFilter
  );

  // Filter full dataset first, then paginate
  const filteredRegistrations = React.useMemo(() => {
    const all = attendeesData?.registrations ?? [];
    const needle = attendeeSearch.trim().toLowerCase();
    if (!needle) return all;

    return all.filter((reg) => {
      const ext = reg as unknown as {
        participantPhone?: string | null;
        teamName?: string | null;
        team?: { name?: string | null } | null;
        externalParticipant?: { phone?: string | null } | null;
        user?: { phone?: string | null; rollNumber?: string | null } | null;
      };
      const answers = (reg.formAnswers || {}) as Record<string, unknown>;
      const teamLeader = (
        answers.teamLeader && typeof answers.teamLeader === 'object' ? answers.teamLeader : {}
      ) as Record<string, unknown>;
      const teamMembers = Array.isArray(answers.teamMembers)
        ? (answers.teamMembers as Array<Record<string, unknown>>)
        : [];
      const memberValues = teamMembers.flatMap((m) => [
        m?.name,
        m?.email,
        m?.rollNumber,
        m?.phone,
        m?.collegeName,
        m?.institutionName,
      ]);

      const candidates = [
        reg.participantName,
        reg.user?.name,
        reg.participantEmail,
        reg.user?.email,
        reg.participantRollNumber,
        ext.user?.rollNumber,
        reg.participantCollegeName,
        ext.participantPhone,
        ext.user?.phone,
        ext.externalParticipant?.phone,
        ext.teamName,
        ext.team?.name,
        answers.teamName,
        teamLeader.name,
        teamLeader.email,
        teamLeader.rollNumber,
        teamLeader.phone,
        teamLeader.collegeName,
        teamLeader.institutionName,
        ...memberValues,
      ];

      return candidates.some((val) =>
        (typeof val === 'string' ? val : '').toLowerCase().includes(needle)
      );
    });
  }, [attendeesData?.registrations, attendeeSearch]);

  const totalFilteredPages = Math.max(
    1,
    Math.ceil(filteredRegistrations.length / ATTENDEES_PAGE_SIZE)
  );

  const paginatedRegistrations = React.useMemo(() => {
    const startIdx = (attendeePage - 1) * ATTENDEES_PAGE_SIZE;
    return filteredRegistrations.slice(startIdx, startIdx + ATTENDEES_PAGE_SIZE);
  }, [filteredRegistrations, attendeePage]);

  React.useEffect(() => {
    if (attendeePage > totalFilteredPages) {
      setAttendeePage(totalFilteredPages);
    }
  }, [attendeePage, totalFilteredPages]);

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const res = await apiClient.get(`/events/${eventId}/export`, {
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `attendees-${eventId}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Failed to export attendees CSV:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // Mutations
  const updateEventMutation = useUpdateClubEventMutation(slug);
  const cancelEventMutation = useCancelClubEventMutation(slug);
  const deleteEventMutation = useDeleteClubEventMutation(slug);

  // Form State (using fallback to loaded event data)
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [customDescription, setCustomDescription] = useState<string | null>(null);
  const [customLocation, setCustomLocation] = useState<string | null>(null);
  const [customStartAt, setCustomStartAt] = useState<string | null>(null);
  const [customEndAt, setCustomEndAt] = useState<string | null>(null);
  const [customRegistrationDeadline, setCustomRegistrationDeadline] = useState<string | null>(null);
  const [customRegistrationUrl, setCustomRegistrationUrl] = useState<string | null>(null);
  const [customVisibility, setCustomVisibility] = useState<EventVisibility | null>(null);
  const [customTeamEnabled, setCustomTeamEnabled] = useState<boolean | null>(null);
  const [customMinTeamSize, setCustomMinTeamSize] = useState<number | null>(null);
  const [customMaxTeamSize, setCustomMaxTeamSize] = useState<number | null>(null);
  const [customAllowSolo, setCustomAllowSolo] = useState<boolean | null>(null);
  const [isVisibilityConfirmOpen, setIsVisibilityConfirmOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const title = customTitle ?? (event?.title || '');
  const description = customDescription ?? (event?.description || '');
  const location = customLocation ?? (event?.location || '');
  const startAt = customStartAt ?? formatDateForInput(event?.startAt);
  const endAt = customEndAt ?? formatDateForInput(event?.endAt);
  const registrationDeadline =
    customRegistrationDeadline ??
    formatDateForInput(
      (event as unknown as { registrationDeadline?: string | null })?.registrationDeadline
    );
  const registrationUrl =
    customRegistrationUrl ??
    (event?.registrationUrl ||
      (event as unknown as { url?: string })?.url ||
      (event as unknown as { externalUrl?: string })?.externalUrl ||
      '');
  const currentVisibility: EventVisibility = event?.visibility || 'COLLEGE';
  const visibility: EventVisibility = customVisibility ?? currentVisibility;

  const existingTeamSettings = (
    (event?.customFormDefinition as Record<string, unknown> | null | undefined)?.teamSettings as
      | {
          enabled?: boolean;
          minTeamSize?: number;
          maxTeamSize?: number;
          allowIndividual?: boolean;
        }
      | undefined
  ) || {};
  const enableTeamRegistration = customTeamEnabled ?? Boolean(existingTeamSettings.enabled);
  const minTeamSize = customMinTeamSize ?? (existingTeamSettings.minTeamSize || 2);
  const maxTeamSize = customMaxTeamSize ?? (existingTeamSettings.maxTeamSize || 4);
  const allowIndividualRegistration =
    customAllowSolo ?? (existingTeamSettings.allowIndividual !== false);

  // Cover Image State
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverDeleting, setCoverDeleting] = useState(false);

  // Gallery Upload State
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryUploadProgress, setGalleryUploadProgress] = useState<string | null>(null);
  const [isGalleryDragging, setIsGalleryDragging] = useState(false);
  const [deletingPublicId, setDeletingPublicId] = useState<string | null>(null);

  // Google Photos Album Link State
  const existingAlbumUrl = (event?.photosAlbumUrl || event?.customFormDefinition?.photosAlbumUrl || '') as string;
  const [albumUrlInput, setAlbumUrlInput] = useState<string | null>(null);
  const [savingAlbumUrl, setSavingAlbumUrl] = useState(false);

  // Winners & Prizes State
  const rawWinners = (event?.winners || event?.customFormDefinition?.winners || []) as EventWinner[];
  const [winnerModalOpen, setWinnerModalOpen] = useState(false);
  const [editingWinner, setEditingWinner] = useState<EventWinner | null>(null);
  const [winnerPosition, setWinnerPosition] = useState<number>(1);
  const [winnerTitle, setWinnerTitle] = useState('');
  const [winnerName, setWinnerName] = useState('');
  const [winnerRegistrationId, setWinnerRegistrationId] = useState<string | null>(null);
  const [winnerRollNumber, setWinnerRollNumber] = useState('');
  const [winnerCollegeName, setWinnerCollegeName] = useState('');
  const [winnerDepartment, setWinnerDepartment] = useState('');
  const [winnerMembers, setWinnerMembers] = useState<Array<{ name: string; rollNumber?: string; email?: string }>>([]);
  const [winnerPrize, setWinnerPrize] = useState('');
  const [winnerCertificateTitle, setWinnerCertificateTitle] = useState('');
  const [winnerDescription, setWinnerDescription] = useState('');
  const [attendeePickerSearch, setAttendeePickerSearch] = useState('');
  const [isCustomEntry, setIsCustomEntry] = useState(false);
  const [winnerPhotoUrl, setWinnerPhotoUrl] = useState('');
  const [winnerPhotoPublicId, setWinnerPhotoPublicId] = useState('');
  const [winnerPhotoUploading, setWinnerPhotoUploading] = useState(false);
  const [isWinnerPhotoDragging, setIsWinnerPhotoDragging] = useState(false);
  const [savingWinner, setSavingWinner] = useState(false);
  const [deletingWinnerId, setDeletingWinnerId] = useState<string | null>(null);

  // Confirmation Modals State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Toast State
  const [toastMessage, setToastMessage] = useState('');
  const [toastError, setToastError] = useState('');

  const showToast = (msg: string, isErr = false) => {
    if (isErr) {
      setToastError(msg);
      setTimeout(() => setToastError(''), 4000);
    } else {
      setToastMessage(msg);
      setTimeout(() => setToastMessage(''), 4000);
    }
  };

  // Submit Event Edits
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim() || !description.trim() || !location.trim() || !startAt) {
      setFormError('Title, description, location, and start date are required.');
      return;
    }

    const start = new Date(startAt);
    if (isNaN(start.getTime())) {
      setFormError('Start date/time is invalid.');
      return;
    }

    if (endAt) {
      const end = new Date(endAt);
      if (isNaN(end.getTime())) {
        setFormError('End date/time is invalid.');
        return;
      }
      if (end <= start) {
        setFormError('End date/time must be after start date/time.');
        return;
      }
    }

    if (registrationDeadline) {
      const deadline = new Date(registrationDeadline);
      if (isNaN(deadline.getTime())) {
        setFormError('Registration deadline is invalid.');
        return;
      }
      if (deadline > start) {
        setFormError('Registration deadline cannot be after event start date/time.');
        return;
      }
    }

    if (enableTeamRegistration && maxTeamSize < minTeamSize) {
      setFormError('Max team size must be greater than or equal to min team size.');
      return;
    }

    // Check if visibility changed relative to the loaded event
    if (customVisibility !== null && customVisibility !== currentVisibility) {
      setIsVisibilityConfirmOpen(true);
      return;
    }

    await doSaveEvent();
  };

  const doSaveEvent = async () => {
    try {
      const existingCustomForm =
        event?.customFormDefinition && typeof event.customFormDefinition === 'object'
          ? (event.customFormDefinition as Record<string, unknown>)
          : {};

      const nextCustomFormDefinition = {
        ...existingCustomForm,
        teamSettings: {
          enabled: enableTeamRegistration,
          minTeamSize: Number(minTeamSize) || 2,
          maxTeamSize: Math.max(Number(minTeamSize) || 2, Number(maxTeamSize) || 2),
          allowIndividual: allowIndividualRegistration,
        },
      };

      await updateEventMutation.mutateAsync({
        clubId,
        eventId,
        data: {
          title: title.trim(),
          description: description.trim(),
          location: location.trim(),
          registrationUrl: registrationUrl.trim() || undefined,
          startAt: new Date(startAt).toISOString(),
          endAt: endAt ? new Date(endAt).toISOString() : null,
          registrationDeadline: registrationDeadline
            ? new Date(registrationDeadline).toISOString()
            : null,
          visibility,
          customFormDefinition: nextCustomFormDefinition as unknown as Record<string, unknown>,
        } as Parameters<typeof updateEventMutation.mutateAsync>[0]['data'],
      });

      showToast('Event updated successfully!');
      setCustomTitle(null);
      setCustomDescription(null);
      setCustomLocation(null);
      setCustomStartAt(null);
      setCustomEndAt(null);
      setCustomRegistrationDeadline(null);
      setCustomRegistrationUrl(null);
      setCustomVisibility(null);
      setCustomTeamEnabled(null);
      setCustomMinTeamSize(null);
      setCustomMaxTeamSize(null);
      setCustomAllowSolo(null);
      setIsVisibilityConfirmOpen(false);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to update event.';
      setFormError(message);
    }
  };

  // Cancel Event
  const handleCancelEvent = async () => {
    try {
      await cancelEventMutation.mutateAsync({ clubId, eventId });
      setIsCancelModalOpen(false);
      showToast('Event has been cancelled.');
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to cancel event.';
      showToast(message, true);
    }
  };

  // Delete Event Permanently
  const handleDeleteEvent = async () => {
    try {
      await deleteEventMutation.mutateAsync({ eventId, clubId });
      setIsDeleteModalOpen(false);
      showToast('Event deleted permanently.');
      router.push(getPath(`/manager/clubs/${clubId}`));
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to delete event.';
      showToast(message, true);
    }
  };

  // Cover Image Upload
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('cover', file);

    try {
      setCoverUploading(true);
      await uploadEventCover(eventId, formData);
      showToast('Cover image uploaded!');
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to upload cover image.';
      showToast(message, true);
    } finally {
      setCoverUploading(false);
    }
  };

  // Cover Image Delete
  const handleCoverDelete = async () => {
    if (!window.confirm('Are you sure you want to remove the cover image?')) return;

    try {
      setCoverDeleting(true);
      await deleteEventCover(eventId);
      showToast('Cover image removed.');
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to remove cover image.';
      showToast(message, true);
    } finally {
      setCoverDeleting(false);
    }
  };

  // Multi-image Gallery Upload (Chunked batching for unlimited photos)
  const uploadPhotoFiles = async (files: File[]) => {
    const validFiles = files.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      showToast('Please select valid image files to upload.', true);
      return;
    }

    const BATCH_SIZE = 20; // Safe chunk size for upload payloads
    const totalFiles = validFiles.length;
    setGalleryUploading(true);

    try {
      for (let i = 0; i < totalFiles; i += BATCH_SIZE) {
        const batch = validFiles.slice(i, i + BATCH_SIZE);
        const batchProgress = totalFiles > BATCH_SIZE
          ? `Uploading photos (${i + 1}–${Math.min(i + batch.length, totalFiles)} of ${totalFiles})...`
          : `Uploading ${totalFiles} ${totalFiles === 1 ? 'photo' : 'photos'}...`;
        setGalleryUploadProgress(batchProgress);

        const formData = new FormData();
        batch.forEach((file) => {
          formData.append('images', file);
        });

        await uploadEventGallery(eventId, formData);
      }

      showToast(`Successfully uploaded ${totalFiles} ${totalFiles === 1 ? 'photo' : 'photos'} to the gallery!`);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to upload gallery images.';
      showToast(message, true);
    } finally {
      setGalleryUploading(false);
      setGalleryUploadProgress(null);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    await uploadPhotoFiles(files);
    e.target.value = '';
  };

  const handleGalleryDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsGalleryDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    await uploadPhotoFiles(files);
  };

  const handleGalleryDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsGalleryDragging(true);
  };

  const handleGalleryDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsGalleryDragging(false);
  };

  // Google Photos / External Album URL Save
  const handleSaveAlbumUrl = async () => {
    try {
      setSavingAlbumUrl(true);
      const urlToSave = (albumUrlInput ?? existingAlbumUrl).trim();

      const prevFormDef =
        event?.customFormDefinition && typeof event.customFormDefinition === 'object'
          ? (event.customFormDefinition as Record<string, unknown>)
          : {};

      const nextCustomFormDefinition = {
        ...prevFormDef,
        photosAlbumUrl: urlToSave || null,
      };

      await updateEventMutation.mutateAsync({
        clubId,
        eventId,
        data: {
          customFormDefinition: nextCustomFormDefinition,
        } as Parameters<typeof updateEventMutation.mutateAsync>[0]['data'],
      });

      showToast(urlToSave ? 'Album link saved successfully!' : 'Album link cleared.');
      setAlbumUrlInput(null);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to save album link.';
      showToast(message, true);
    } finally {
      setSavingAlbumUrl(false);
    }
  };

  // Winners Management Handlers
  const openAddWinnerModal = () => {
    setEditingWinner(null);
    setWinnerPosition(1);
    setWinnerTitle('1st Place - Winner');
    setWinnerName('');
    setWinnerRegistrationId(null);
    setWinnerRollNumber('');
    setWinnerCollegeName('');
    setWinnerDepartment('');
    setWinnerMembers([]);
    setWinnerPrize('');
    setWinnerCertificateTitle('');
    setWinnerDescription('');
    setWinnerPhotoUrl('');
    setWinnerPhotoPublicId('');
    setAttendeePickerSearch('');
    setIsCustomEntry(false);
    setWinnerModalOpen(true);
  };

  const openEditWinnerModal = (w: EventWinner) => {
    setEditingWinner(w);
    setWinnerPosition(w.position || 1);
    setWinnerTitle(w.title || '');
    setWinnerName(w.name || '');
    setWinnerRegistrationId(w.registrationId || null);
    setWinnerRollNumber(w.rollNumber || '');
    setWinnerCollegeName(w.collegeName || '');
    setWinnerDepartment(w.department || '');
    setWinnerMembers(w.members || []);
    setWinnerPrize(w.prize || '');
    setWinnerCertificateTitle(w.certificateTitle || '');
    setWinnerDescription(w.description || '');
    setWinnerPhotoUrl(w.photoUrl || '');
    setWinnerPhotoPublicId(w.photoPublicId || '');
    setAttendeePickerSearch('');
    setIsCustomEntry(!w.registrationId);
    setWinnerModalOpen(true);
  };

  const handleSelectAttendeeForWinner = (reg: NonNullable<typeof attendeesData>['registrations'][number]) => {
    const ext = reg as unknown as {
      teamName?: string | null;
      team?: { name?: string | null; members?: Array<{ name: string; rollNumber?: string; email?: string }> } | null;
      user?: { name?: string; rollNumber?: string; department?: { name?: string } } | null;
    };
    const answers = (reg.formAnswers || {}) as Record<string, unknown>;
    const teamLeader = (
      answers.teamLeader && typeof answers.teamLeader === 'object' ? answers.teamLeader : {}
    ) as Record<string, unknown>;
    const rawTeamMembers = Array.isArray(answers.teamMembers)
      ? (answers.teamMembers as Array<Record<string, unknown>>)
      : [];

    const isTeam = Boolean(ext.teamName || ext.team?.name || answers.teamName || rawTeamMembers.length > 0);
    const displayName =
      ext.teamName ||
      ext.team?.name ||
      (answers.teamName as string) ||
      reg.participantName ||
      reg.user?.name ||
      '';

    const membersList: Array<{ name: string; rollNumber?: string; email?: string }> = [];
    if (isTeam) {
      if (teamLeader.name) {
        membersList.push({
          name: String(teamLeader.name) + ' (Lead)',
          rollNumber: teamLeader.rollNumber ? String(teamLeader.rollNumber) : undefined,
          email: teamLeader.email ? String(teamLeader.email) : undefined,
        });
      }
      rawTeamMembers.forEach((m) => {
        if (m.name) {
          membersList.push({
            name: String(m.name),
            rollNumber: m.rollNumber ? String(m.rollNumber) : undefined,
            email: m.email ? String(m.email) : undefined,
          });
        }
      });
    }

    setWinnerRegistrationId(reg.id);
    setWinnerName(displayName);
    setWinnerRollNumber(reg.participantRollNumber || ext.user?.rollNumber || (teamLeader.rollNumber as string) || '');
    setWinnerCollegeName(reg.participantCollegeName || (teamLeader.collegeName as string) || '');
    setWinnerDepartment(ext.user?.department?.name || '');
    setWinnerMembers(membersList);
    setIsCustomEntry(false);
  };

  const handleWinnerPhotoUploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', true);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Winner photo must be smaller than 5 MB.', true);
      return;
    }
    const formData = new FormData();
    formData.append('photo', file);

    try {
      setWinnerPhotoUploading(true);
      const res = await uploadWinnerPhoto(eventId, formData);
      const photoUrl = (res as any)?.photoUrl || (res as any)?.data?.photoUrl || '';
      const photoPublicId = (res as any)?.photoPublicId || (res as any)?.data?.photoPublicId || '';

      if (!photoUrl) {
        throw new Error('Photo URL not returned by server.');
      }

      setWinnerPhotoUrl(photoUrl);
      setWinnerPhotoPublicId(photoPublicId);
      showToast('Winner photo uploaded successfully!');
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || (err as Error)?.message || 'Failed to upload winner photo.';
      showToast(message, true);
    } finally {
      setWinnerPhotoUploading(false);
    }
  };

  // ============================================================================
  // Clipboard Copy-Paste Helpers (Photo Gallery & Winner Photos)
  // ============================================================================

  // Helper: Extract image files from clipboard DataTransfer (Ctrl+V events)
  const extractImagesFromClipboard = (clipboardData: DataTransfer | null): File[] => {
    if (!clipboardData) return [];
    const files: File[] = [];

    // 1. Check clipboardData.files first (e.g. copied image files from file explorer or browser)
    if (clipboardData.files && clipboardData.files.length > 0) {
      for (let i = 0; i < clipboardData.files.length; i++) {
        const file = clipboardData.files[i];
        if (file.type.startsWith('image/')) {
          files.push(file);
        }
      }
    }

    // 2. If no files found, inspect clipboardData.items (handles screenshots, copied bitmap/canvas)
    if (files.length === 0 && clipboardData.items) {
      for (let i = 0; i < clipboardData.items.length; i++) {
        const item = clipboardData.items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const ext = item.type.split('/')[1] || 'png';
            const namedFile =
              file.name && file.name !== 'image.png'
                ? file
                : new File([file], `pasted_image_${Date.now()}_${i + 1}.${ext}`, { type: item.type });
            files.push(namedFile);
          }
        }
      }
    }

    return files;
  };

  // Helper: Read images directly from system clipboard using navigator.clipboard.read()
  const readImagesFromSystemClipboard = async (): Promise<File[]> => {
    if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.read) {
      throw new Error('DIRECT_READ_NOT_SUPPORTED');
    }
    const items = await navigator.clipboard.read();
    const files: File[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      for (const type of item.types) {
        if (type.startsWith('image/')) {
          const blob = await item.getType(type);
          const ext = type.split('/')[1] || 'png';
          const file = new File([blob], `pasted_image_${Date.now()}_${i + 1}.${ext}`, { type });
          files.push(file);
        }
      }
    }

    return files;
  };

  // Gallery: Paste button click handler
  const handleGalleryPasteFromClipboard = async () => {
    try {
      const files = await readImagesFromSystemClipboard();
      if (files.length === 0) {
        showToast('No image found in clipboard. Copy an image first, then paste.', true);
        return;
      }
      showToast(`Pasting and uploading ${files.length} photo(s)...`);
      await uploadPhotoFiles(files);
    } catch (err: unknown) {
      console.warn('Clipboard read error:', err);
      showToast('Could not read clipboard automatically. Please press Ctrl+V / Cmd+V to paste.', true);
    }
  };

  // Gallery: Dropzone paste event handler
  const handleGalleryPaste = async (e: React.ClipboardEvent) => {
    const files = extractImagesFromClipboard(e.clipboardData);
    if (files.length > 0) {
      e.preventDefault();
      showToast(`Pasting and uploading ${files.length} photo(s)...`);
      await uploadPhotoFiles(files);
    }
  };

  // Winner: Paste button click handler
  const handleWinnerPhotoPasteFromClipboard = async () => {
    try {
      const files = await readImagesFromSystemClipboard();
      if (files.length === 0) {
        showToast('No image found in clipboard. Copy an image first, then paste.', true);
        return;
      }
      showToast('Pasting winner photo from clipboard...');
      await handleWinnerPhotoUploadFile(files[0]);
    } catch (err: unknown) {
      console.warn('Clipboard read error:', err);
      showToast('Could not read clipboard automatically. Please press Ctrl+V / Cmd+V to paste.', true);
    }
  };

  // Winner: Dropzone paste event handler
  const handleWinnerPhotoPaste = async (e: React.ClipboardEvent) => {
    const files = extractImagesFromClipboard(e.clipboardData);
    if (files.length > 0) {
      e.preventDefault();
      await handleWinnerPhotoUploadFile(files[0]);
    }
  };

  // Global Keyboard Paste Listener (Ctrl+V / Cmd+V anywhere on page)
  useEffect(() => {
    const handleGlobalPaste = async (e: ClipboardEvent) => {
      // 1. If winner modal is open:
      if (winnerModalOpen) {
        const imageFiles = extractImagesFromClipboard(e.clipboardData);
        if (imageFiles.length > 0) {
          e.preventDefault();
          showToast('Pasting winner photo from clipboard...');
          await handleWinnerPhotoUploadFile(imageFiles[0]);
        }
        return;
      }

      // 2. If Winner modal is not open, ignore if user is currently typing in an input/textarea
      const activeEl = document.activeElement as HTMLElement | null;
      const isTyping =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable);

      if (isTyping) return;

      const imageFiles = extractImagesFromClipboard(e.clipboardData);
      if (imageFiles.length > 0) {
        e.preventDefault();
        showToast(`Detected ${imageFiles.length} pasted image(s) from clipboard! Uploading...`);
        await uploadPhotoFiles(imageFiles);
      }
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [winnerModalOpen, uploadPhotoFiles, handleWinnerPhotoUploadFile]);

  const handleSaveWinner = async () => {
    if (!winnerTitle.trim() || !winnerName.trim()) {
      showToast('Winner title/position and recipient name are required.', true);
      return;
    }

    try {
      setSavingWinner(true);
      const winnerId = editingWinner?.id || `winner_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newEntry: EventWinner = {
        id: winnerId,
        position: winnerPosition,
        title: winnerTitle.trim(),
        name: winnerName.trim(),
        registrationId: winnerRegistrationId || undefined,
        rollNumber: winnerRollNumber.trim() || undefined,
        collegeName: winnerCollegeName.trim() || undefined,
        department: winnerDepartment.trim() || undefined,
        members: winnerMembers.length > 0 ? winnerMembers : undefined,
        prize: winnerPrize.trim() || undefined,
        certificateTitle: winnerCertificateTitle.trim() || undefined,
        description: winnerDescription.trim() || undefined,
        photoUrl: winnerPhotoUrl || undefined,
        photoPublicId: winnerPhotoPublicId || undefined,
      };

      const updatedWinners = editingWinner
        ? rawWinners.map((w) => (w.id === editingWinner.id ? newEntry : w))
        : [...rawWinners, newEntry];

      // Sort by position ascending while keeping all custom / multi-winner entries preserved
      updatedWinners.sort((a, b) => (a.position || 0) - (b.position || 0));

      const prevFormDef =
        event?.customFormDefinition && typeof event.customFormDefinition === 'object'
          ? (event.customFormDefinition as Record<string, unknown>)
          : {};

      const nextCustomFormDefinition = {
        ...prevFormDef,
        winners: updatedWinners,
      };

      await updateEventMutation.mutateAsync({
        clubId,
        eventId,
        data: {
          customFormDefinition: nextCustomFormDefinition,
        } as Parameters<typeof updateEventMutation.mutateAsync>[0]['data'],
      });

      showToast(editingWinner ? 'Winner updated!' : 'Winner added successfully!');
      setWinnerModalOpen(false);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to save winner.';
      showToast(message, true);
    } finally {
      setSavingWinner(false);
    }
  };

  const handleDeleteWinner = async (w: EventWinner) => {
    if (!window.confirm(`Remove "${w.name}" from the event winners?`)) return;

    try {
      setDeletingWinnerId(w.id);
      const updatedWinners = rawWinners.filter((entry) => entry.id !== w.id);

      const prevFormDef =
        event?.customFormDefinition && typeof event.customFormDefinition === 'object'
          ? (event.customFormDefinition as Record<string, unknown>)
          : {};

      const nextCustomFormDefinition = {
        ...prevFormDef,
        winners: updatedWinners,
      };

      await updateEventMutation.mutateAsync({
        clubId,
        eventId,
        data: {
          customFormDefinition: nextCustomFormDefinition,
        } as Parameters<typeof updateEventMutation.mutateAsync>[0]['data'],
      });

      if (w.photoPublicId) {
        void deleteWinnerPhoto(eventId, w.photoPublicId).catch(() => {});
      }

      showToast('Winner removed.');
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to remove winner.';
      showToast(message, true);
    } finally {
      setDeletingWinnerId(null);
    }
  };

  // Single Gallery Image Delete
  const handleGalleryImageDelete = async (publicId: string) => {
    if (!window.confirm('Remove this photo from the event gallery?')) return;

    try {
      setDeletingPublicId(publicId);
      await deleteEventGalleryImage(eventId, publicId);
      showToast('Photo removed from gallery.');
      queryClient.invalidateQueries({
        queryKey: queryKeys.tenant(slug).events.detail(clubId, eventId),
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to remove photo.';
      showToast(message, true);
    } finally {
      setDeletingPublicId(null);
    }
  };

  const isCancelledOrCompleted =
    event?.status === 'CANCELLED' || event?.status === 'COMPLETED';
  const gallery = Array.isArray(event?.gallery) ? event.gallery : [];

  return (
    <ManagerLayout slug={slug}>
      <div className="space-y-10 animate-in fade-in duration-300">
        {/* Toast Notifications */}
        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 flex items-center gap-3 px-4 py-3 bg-emerald-950 border border-emerald-500/40 text-emerald-300 rounded-xl shadow-xl text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {toastError && (
          <div className="fixed top-20 right-6 z-50 flex items-center gap-3 px-4 py-3 bg-rose-950 border border-rose-500/40 text-rose-300 rounded-xl shadow-xl text-sm">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{toastError}</span>
          </div>
        )}

        {/* Back Button */}
        <div>
          <Link
            href={getPath(`/manager/clubs/${clubId}`)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] transition-colors hover:bg-[var(--primary-soft)]/60 cursor-pointer shadow-xs"
          >
            <ArrowLeft className="h-4 w-4 text-[var(--primary)]" />
            <span>Back to Club Management</span>
          </Link>
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 animate-dashboard-skeleton space-y-4">
            <div className="h-8 bg-[var(--line)]/50 rounded-xl w-1/3" />
            <div className="h-4 bg-[var(--line)]/30 rounded-xl w-2/3" />
          </div>
        ) : isError || !event ? (
          <div className="rounded-3xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-6 flex items-center justify-between text-rose-700 dark:text-rose-300 text-sm shadow-xs">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
              <span className="font-medium">Failed to load event details.</span>
            </div>
            <button
              onClick={() => refetchEvent()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-200/60 dark:bg-rose-900/50 px-3 py-1 text-xs font-bold uppercase transition hover:bg-rose-200 dark:hover:bg-rose-900 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Magazine Hero Banner for Event */}
            <EventHero event={event}>
              <div className="flex items-center gap-2.5 flex-wrap">
                {!isCancelledOrCompleted && (
                  <button
                    onClick={() => setIsCancelModalOpen(true)}
                    className="inline-flex min-h-9 items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 border border-amber-300/80 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Cancel Event</span>
                  </button>
                )}

                <button
                  onClick={() => setIsDeleteModalOpen(true)}
                  className="inline-flex min-h-9 items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white border border-rose-400/80 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Event</span>
                </button>
              </div>
            </EventHero>

            {/* Section 1: Edit Event Details Form */}
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 lg:p-8 space-y-6 shadow-xs">
              <div className="flex items-center gap-3 border-b border-[var(--line)] pb-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
                    Edit Event Details
                  </h2>
                  <p className="text-xs text-[var(--ink-soft)]">
                    Update schedule, venue, registration URL, and visibility settings
                  </p>
                </div>
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSaveEvent} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Event Title */}
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)] mb-1.5">
                      Event Title *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder-[var(--ink-soft)]/60 focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)] transition-all"
                      required
                    />
                  </div>

                  {/* Location */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)] mb-1.5">
                      Location *
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setCustomLocation(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder-[var(--ink-soft)]/60 focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)] transition-all"
                      required
                    />
                  </div>

                  {/* Registration URL */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)] mb-1.5 flex items-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--primary)]" />
                      <span>Registration / Redirect URL</span>
                    </label>
                    <input
                      type="url"
                      value={registrationUrl}
                      onChange={(e) => setCustomRegistrationUrl(e.target.value)}
                      placeholder="e.g. https://forms.google.com/your-form"
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder-[var(--ink-soft)]/60 focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)] transition-all"
                    />
                  </div>

                  {/* Description */}
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)] mb-1.5">
                      Description *
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setCustomDescription(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder-[var(--ink-soft)]/60 focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)] resize-none transition-all"
                      required
                    />
                  </div>

                  {/* Event Visibility Selector */}
                  <div className="md:col-span-2 pt-2 border-t border-[var(--line)]">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                        Event Visibility *
                      </label>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span className="text-[var(--ink-soft)]">Current Setting:</span>
                        {currentVisibility === 'PUBLIC' ? (
                          <span className="text-emerald-500 uppercase">Public Event</span>
                        ) : (
                          <span className="text-[var(--primary)] uppercase">College Only</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* College Only Option */}
                      <div
                        onClick={() => setCustomVisibility('COLLEGE')}
                        className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                          visibility === 'COLLEGE'
                            ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                            : 'border-[var(--line)] bg-[var(--bg)]/50 hover:border-[var(--primary)]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <Building2
                              className={`w-4 h-4 ${
                                visibility === 'COLLEGE' ? 'text-[var(--primary)]' : 'text-[var(--ink-soft)]'
                              }`}
                            />
                            <span
                              className={`text-xs font-bold ${
                                visibility === 'COLLEGE' ? 'text-[var(--ink)]' : 'text-[var(--ink-soft)]'
                              }`}
                            >
                              College Only
                            </span>
                          </div>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              visibility === 'COLLEGE' ? 'border-[var(--primary)]' : 'border-[var(--line)]'
                            }`}
                          >
                            {visibility === 'COLLEGE' && (
                              <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-soft)] leading-relaxed">
                          Only students belonging to this college can register. External guest and cross-college registrations are unavailable.
                        </p>
                      </div>

                      {/* Public Event Option */}
                      <div
                        onClick={() => setCustomVisibility('PUBLIC')}
                        className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                          visibility === 'PUBLIC'
                            ? 'border-emerald-500 bg-emerald-500/10'
                            : 'border-[var(--line)] bg-[var(--bg)]/50 hover:border-emerald-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <Globe
                              className={`w-4 h-4 ${
                                visibility === 'PUBLIC' ? 'text-emerald-500' : 'text-[var(--ink-soft)]'
                              }`}
                            />
                            <span
                              className={`text-xs font-bold ${
                                visibility === 'PUBLIC' ? 'text-[var(--ink)]' : 'text-[var(--ink-soft)]'
                              }`}
                            >
                              Public Event
                            </span>
                          </div>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              visibility === 'PUBLIC' ? 'border-emerald-500' : 'border-[var(--line)]'
                            }`}
                          >
                            {visibility === 'PUBLIC' && (
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-soft)] leading-relaxed">
                          Platform-wide discovery. Students from other colleges and external guests (via email OTP) can discover and register.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Date Pickers */}
                  <div className="md:col-span-2 pt-2 border-t border-[var(--line)] grid grid-cols-1 md:grid-cols-2 gap-4">
                    <DateTimePicker
                      label="Start Date & Time"
                      value={startAt}
                      onChange={(val) => setCustomStartAt(val)}
                      required
                    />

                    <DateTimePicker
                      label="End Date & Time (Optional)"
                      value={endAt}
                      onChange={(val) => setCustomEndAt(val)}
                      min={startAt}
                    />
                  </div>

                  {/* Registration Deadline */}
                  <div className="md:col-span-2 space-y-1.5">
                    <DateTimePicker
                      label="Registration Deadline (Optional)"
                      value={registrationDeadline}
                      onChange={(val) => setCustomRegistrationDeadline(val)}
                      max={startAt}
                    />
                    <p className="text-[11px] text-[var(--ink-soft)]">
                      When student registrations and ticket sales automatically close. Defaults to event start time if omitted.
                    </p>
                  </div>

                  {/* Team Registration */}
                  <div className="md:col-span-2 pt-3 border-t border-[var(--line)] space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                          Team Registration
                        </p>
                        <p className="text-[11px] text-[var(--ink-soft)] mt-0.5">
                          Allow participants to register as a team with a team leader and teammates.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enableTeamRegistration}
                        onClick={() => setCustomTeamEnabled(!enableTeamRegistration)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 ${
                          enableTeamRegistration ? 'bg-[var(--primary)]' : 'bg-[var(--line)]'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ${
                            enableTeamRegistration ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {enableTeamRegistration && (
                      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/60 p-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-[var(--ink)] mb-1.5">
                              Min Team Size *
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={10}
                              value={minTeamSize}
                              onChange={(e) => {
                                const val = Math.max(2, Math.min(10, Number(e.target.value) || 2));
                                setCustomMinTeamSize(val);
                                if (maxTeamSize < val) {
                                  setCustomMaxTeamSize(val);
                                }
                              }}
                              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)] transition-all"
                              required
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[var(--ink)] mb-1.5">
                              Max Team Size *
                            </label>
                            <input
                              type="number"
                              min={minTeamSize}
                              max={20}
                              value={maxTeamSize}
                              onChange={(e) => {
                                const val = Math.max(minTeamSize, Math.min(20, Number(e.target.value) || minTeamSize));
                                setCustomMaxTeamSize(val);
                              }}
                              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)] transition-all"
                              required
                            />
                          </div>
                        </div>

                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={allowIndividualRegistration}
                            onChange={(e) => setCustomAllowSolo(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-[var(--line)] text-[var(--primary)] focus:ring-[var(--primary)]"
                          />
                          <div className="text-xs">
                            <span className="font-bold text-[var(--ink)] block">
                              Allow Solo / Individual Registrations
                            </span>
                            <span className="text-[11px] text-[var(--ink-soft)]">
                              Candidates can choose to register either as a single individual or form a team.
                            </span>
                          </div>
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={updateEventMutation.isPending}
                    className="inline-flex min-h-11 items-center gap-2 px-6 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-strong)] text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {updateEventMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Section 2: Cover Image Section */}
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 lg:p-8 space-y-6 shadow-xs">
              <div className="flex items-center gap-3 border-b border-[var(--line)] pb-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
                    Event Cover Image
                  </h2>
                  <p className="text-xs text-[var(--ink-soft)]">
                    Upload a high-resolution cover image to showcase on the campus event feed
                  </p>
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                <div className="relative w-full md:w-80 h-44 rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 overflow-hidden shrink-0 shadow-xs">
                  {event.coverImage?.url ? (
                    <img
                      src={event.coverImage.url}
                      alt={event.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 text-center text-[var(--ink-soft)]">
                      <div className="space-y-1">
                        <ImageIcon className="w-6 h-6 text-[var(--primary)]/60 mx-auto" />
                        <p className="text-xs font-semibold">No cover image uploaded</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <p className="text-xs text-[var(--ink-soft)] font-medium leading-relaxed">
                    Recommended ratio 16:9. Displayed full-bleed across student portal feeds, RSVPs, and certificates.
                  </p>

                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer inline-flex min-h-10 items-center gap-2 px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-strong)] text-white text-xs font-bold rounded-xl shadow-xs transition-colors">
                      {coverUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>
                        {event.coverImage?.url ? 'Replace Cover Image' : 'Upload Cover Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCoverUpload}
                        disabled={coverUploading || coverDeleting}
                        className="hidden"
                      />
                    </label>

                    {event.coverImage?.url && (
                      <button
                        onClick={handleCoverDelete}
                        disabled={coverUploading || coverDeleting}
                        className="inline-flex min-h-10 items-center gap-1.5 px-3 py-2 border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        {coverDeleting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Event Photo Gallery */}
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 lg:p-8 space-y-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
                        Photo Gallery
                      </h2>
                      {gallery.length > 0 && (
                        <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--primary)] border border-[var(--primary)]/20">
                          {gallery.length} {gallery.length === 1 ? 'photo' : 'photos'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-soft)]">
                      Upload photos captured during or after the event. No upload limits.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleGalleryPasteFromClipboard}
                    disabled={galleryUploading}
                    className="cursor-pointer inline-flex min-h-10 items-center gap-1.5 px-3.5 py-2 bg-[var(--surface)] hover:bg-[var(--primary-soft)] border border-[var(--line)] hover:border-[var(--primary)] text-xs font-bold text-[var(--ink)] rounded-xl shadow-xs transition-colors disabled:opacity-50"
                    title="Paste image directly from clipboard (or press Ctrl+V anywhere)"
                  >
                    <ClipboardPaste className="w-4 h-4 text-[var(--primary)]" />
                    <span className="hidden sm:inline">Paste Image</span>
                    <span className="text-[10px] text-[var(--ink-soft)] font-mono font-normal ml-0.5">Ctrl+V</span>
                  </button>

                  <label className="cursor-pointer inline-flex min-h-10 items-center gap-2 px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-strong)] text-white text-xs font-bold rounded-xl shadow-xs transition-colors">
                    {galleryUploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>{galleryUploading ? 'Uploading...' : 'Add Photos'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryUpload}
                      disabled={galleryUploading}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Google Photos / External Shared Album Link Bar */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                    <Camera className="w-4 h-4 text-amber-500" />
                    <span>Google Photos / External Album Link</span>
                  </div>
                  {(albumUrlInput ?? existingAlbumUrl) && (
                    <a
                      href={albumUrlInput ?? existingAlbumUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary)] hover:underline"
                    >
                      <span>Open Album</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-xs text-[var(--ink-soft)]">
                  Paste a link to a shared Google Photos album or drive folder so students and campus visitors can view high-resolution event media.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-soft)]" />
                    <input
                      type="url"
                      value={albumUrlInput ?? existingAlbumUrl}
                      onChange={(e) => setAlbumUrlInput(e.target.value)}
                      placeholder="https://photos.app.goo.gl/... or Google Drive folder URL"
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveAlbumUrl}
                    disabled={savingAlbumUrl || (albumUrlInput === null && existingAlbumUrl === '')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[var(--surface)] hover:bg-[var(--primary-soft)] border border-[var(--line)] hover:border-[var(--primary)] text-xs font-bold text-[var(--ink)] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingAlbumUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Save Link</span>
                  </button>
                </div>
              </div>

              {/* Drag & Drop Upload Zone */}
              <div
                tabIndex={0}
                onPaste={handleGalleryPaste}
                onDragOver={handleGalleryDragOver}
                onDragLeave={handleGalleryDragLeave}
                onDrop={handleGalleryDrop}
                className={`relative rounded-2xl border-2 border-dashed p-6 text-center transition-all focus:outline-hidden focus:border-[var(--primary)] ${
                  isGalleryDragging
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 scale-[1.01] shadow-md'
                    : 'border-[var(--line)] hover:border-[var(--primary)]/60 bg-[var(--bg)]/30'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleGalleryUpload}
                  disabled={galleryUploading}
                  id="gallery-dropzone-input"
                  className="hidden"
                />
                <label htmlFor="gallery-dropzone-input" className="cursor-pointer block space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/20 flex items-center justify-center mx-auto shadow-xs">
                    {galleryUploading ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : (
                      <Upload className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-[var(--ink)]">
                      {galleryUploading
                        ? (galleryUploadProgress || 'Uploading gallery photos...')
                        : isGalleryDragging
                        ? 'Drop photos here to upload'
                        : 'Drag & drop photos here, click to browse, or paste with Ctrl+V'}
                    </p>
                    <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                      Upload multiple images simultaneously. PNG, JPG, WEBP accepted.
                    </p>
                  </div>
                </label>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      handleGalleryPasteFromClipboard();
                    }}
                    disabled={galleryUploading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--surface)] hover:bg-[var(--primary-soft)] border border-[var(--line)] hover:border-[var(--primary)] text-xs font-bold text-[var(--ink)] rounded-xl transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Paste from Clipboard (Ctrl+V)</span>
                  </button>
                </div>

                {galleryUploadProgress && (
                  <div className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-[var(--primary)]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{galleryUploadProgress}</span>
                  </div>
                )}
              </div>

              {/* Gallery Grid */}
              {gallery.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)]/50 p-8 text-center">
                  <ImageIcon className="w-8 h-8 text-[var(--ink-soft)]/50 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[var(--ink)] font-display">
                    No photos in gallery yet
                  </p>
                  <p className="text-xs text-[var(--ink-soft)] mt-1">
                    Upload event photos or drag files directly into the box above to showcase the event.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {gallery.map((img, idx) => (
                    <div
                      key={img.publicId || idx}
                      className="relative group rounded-2xl overflow-hidden border border-[var(--line)] aspect-square bg-[var(--bg)] shadow-xs"
                    >
                      <img
                        src={img.url}
                        alt={`Gallery ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      <button
                        onClick={() => img.publicId && handleGalleryImageDelete(img.publicId)}
                        disabled={deletingPublicId === img.publicId}
                        className="absolute top-2 right-2 p-2 bg-rose-600/90 hover:bg-rose-600 text-white rounded-full transition opacity-90 group-hover:opacity-100 shadow-md cursor-pointer"
                        title="Delete Photo"
                      >
                        {deletingPublicId === img.publicId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 4: Prizes & Winners Management */}
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 lg:p-8 space-y-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
                        Prizes & Winners
                      </h2>
                      {rawWinners.length > 0 && (
                        <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-400 border border-amber-500/20">
                          {rawWinners.length} {rawWinners.length === 1 ? 'winner' : 'winners'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-soft)]">
                      Upload winner photos and award citations for podium finishers, teams, or special honorees.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openAddWinnerModal}
                  className="cursor-pointer inline-flex min-h-10 items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Winner / Prize</span>
                </button>
              </div>

              {rawWinners.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)]/50 p-8 text-center">
                  <Trophy className="w-8 h-8 text-amber-500/50 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[var(--ink)] font-display">
                    No winners or prizes recorded yet
                  </p>
                  <p className="text-xs text-[var(--ink-soft)] mt-1 max-w-md mx-auto">
                    Highlight event champions, runner-ups, and special prizes with photos and award details on the public event page.
                  </p>
                  <button
                    type="button"
                    onClick={openAddWinnerModal}
                    className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 bg-[var(--primary-soft)] hover:bg-[var(--primary-soft)]/80 text-[var(--primary)] text-xs font-bold rounded-xl border border-[var(--primary)]/20 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add First Winner</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {rawWinners.map((winner) => {
                    const is1st = winner.position === 1;
                    const is2nd = winner.position === 2;
                    const is3rd = winner.position === 3;

                    const badgeStyle = is1st
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      : is2nd
                      ? 'bg-slate-400/10 text-slate-700 dark:text-slate-300 border-slate-400/30'
                      : is3rd
                      ? 'bg-amber-700/10 text-amber-800 dark:text-amber-400 border-amber-700/30'
                      : 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30';

                    const IconComponent = is1st ? Trophy : is2nd ? Medal : is3rd ? Award : Sparkles;

                    return (
                      <div
                        key={winner.id}
                        className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 p-4 space-y-3.5 flex flex-col justify-between shadow-xs hover:border-[var(--primary)]/50 transition-colors"
                      >
                        <div className="space-y-3">
                          {/* Rank Badge & Action Buttons */}
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${badgeStyle}`}>
                              <IconComponent className="w-3 h-3" />
                              <span>{winner.title || `Position ${winner.position}`}</span>
                            </span>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditWinnerModal(winner)}
                                className="p-1.5 text-[var(--ink-soft)] hover:text-[var(--primary)] hover:bg-[var(--surface)] rounded-lg transition-colors cursor-pointer"
                                title="Edit Winner"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWinner(winner)}
                                disabled={deletingWinnerId === winner.id}
                                className="p-1.5 text-[var(--ink-soft)] hover:text-rose-600 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Delete Winner"
                              >
                                {deletingWinnerId === winner.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Winner Photo */}
                          {winner.photoUrl ? (
                            <div className="rounded-xl overflow-hidden border border-[var(--line)] aspect-video bg-[var(--surface)]">
                              <img
                                src={winner.photoUrl}
                                alt={winner.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className="rounded-xl border border-dashed border-[var(--line)] aspect-video bg-[var(--surface)] flex flex-col items-center justify-center text-[var(--ink-soft)]/50 p-4">
                              <IconComponent className="w-8 h-8 mb-1" />
                              <span className="text-xs">No photo uploaded</span>
                            </div>
                          )}

                          {/* Winner Details */}
                          <div className="space-y-1">
                            <h3 className="font-display text-base font-bold text-[var(--ink)]">
                              {winner.name}
                            </h3>

                            {(winner.rollNumber || winner.collegeName) && (
                              <p className="text-[11px] text-[var(--ink-soft)] font-medium">
                                {[winner.rollNumber, winner.collegeName].filter(Boolean).join(' • ')}
                              </p>
                            )}

                            {winner.members && winner.members.length > 0 && (
                              <div className="pt-1 flex flex-wrap gap-1">
                                {winner.members.map((m, i) => (
                                  <span
                                    key={i}
                                    className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-soft)]"
                                  >
                                    {m.name}{m.rollNumber ? ` (${m.rollNumber})` : ''}
                                  </span>
                                ))}
                              </div>
                            )}

                            {winner.prize && (
                              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 pt-1">
                                <Award className="w-3.5 h-3.5 shrink-0" />
                                <span>{winner.prize}</span>
                              </p>
                            )}

                            {winner.certificateTitle && (
                              <p className="text-xs font-semibold text-[var(--primary)] flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{winner.certificateTitle}</span>
                              </p>
                            )}

                            {winner.description && (
                              <p className="text-xs text-[var(--ink-soft)] pt-1 line-clamp-2">
                                {winner.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal: Add / Edit Winner */}
            <Modal
              isOpen={winnerModalOpen}
              onClose={() => setWinnerModalOpen(false)}
              title={editingWinner ? 'Edit Winner / Prize' : 'Add Winner / Prize'}
            >
              <div className="space-y-4 pt-2">
                {/* 1. Rank & Position */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                      Position / Rank
                    </label>
                    <select
                      value={winnerPosition}
                      onChange={(e) => {
                        const pos = parseInt(e.target.value, 10) || 1;
                        setWinnerPosition(pos);
                        if (!editingWinner) {
                          if (pos === 1) setWinnerTitle('1st Place - Winner');
                          else if (pos === 2) setWinnerTitle('2nd Place - Runner Up');
                          else if (pos === 3) setWinnerTitle('3rd Place');
                          else if (pos === 4) setWinnerTitle('Consolation Prize');
                          else setWinnerTitle('Special Award / Prize');
                        }
                      }}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--primary)] focus:outline-hidden"
                    >
                      <option value={1}>1st Place (Gold / Champion)</option>
                      <option value={2}>2nd Place (Silver / Runner Up)</option>
                      <option value={3}>3rd Place (Bronze / 2nd Runner Up)</option>
                      <option value={4}>Consolation Prize</option>
                      <option value={5}>Special Category / Mention</option>
                    </select>
                    <p className="text-[10px] text-[var(--ink-soft)] mt-1">
                      Multiple teams or individuals can share the same position rank.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                      Award Title / Category *
                    </label>
                    <input
                      type="text"
                      value={winnerTitle}
                      onChange={(e) => setWinnerTitle(e.target.value)}
                      placeholder="e.g. 1st Place - Champion, Consolation Prize"
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                      required
                    />
                  </div>
                </div>

                {/* 2. Choose from Event Attendees OR Custom Entry */}
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 p-3.5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--ink)]">
                      Recipient / Team Selection
                    </span>
                    <div className="flex items-center gap-1 rounded-xl bg-[var(--surface)] p-1 border border-[var(--line)] text-[11px]">
                      <button
                        type="button"
                        onClick={() => setIsCustomEntry(false)}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                          !isCustomEntry
                            ? 'bg-[var(--primary)] text-white'
                            : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                        }`}
                      >
                        Choose from Attendees ({attendeesData?.registrations?.length || 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCustomEntry(true)}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                          isCustomEntry
                            ? 'bg-[var(--primary)] text-white'
                            : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                        }`}
                      >
                        Manual Entry
                      </button>
                    </div>
                  </div>

                  {!isCustomEntry ? (
                    <div className="space-y-2">
                      {/* Search Attendees */}
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ink-soft)]" />
                        <input
                          type="text"
                          value={attendeePickerSearch}
                          onChange={(e) => setAttendeePickerSearch(e.target.value)}
                          placeholder="Search registered attendees by name, roll number, or team..."
                          className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                        />
                      </div>

                      {/* Selected Attendee Box */}
                      {winnerName ? (
                        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                                {winnerName}
                              </span>
                              {winnerRollNumber && (
                                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                                  ({winnerRollNumber})
                                </span>
                              )}
                            </div>
                            {winnerCollegeName && (
                              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 truncate">
                                {winnerCollegeName}
                              </p>
                            )}
                            {winnerMembers.length > 0 && (
                              <p className="text-[11px] text-emerald-900 dark:text-emerald-200 pt-0.5">
                                Team Members: {winnerMembers.map((m) => m.name).join(', ')}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setWinnerRegistrationId(null);
                              setWinnerName('');
                              setWinnerRollNumber('');
                              setWinnerCollegeName('');
                              setWinnerDepartment('');
                              setWinnerMembers([]);
                            }}
                            className="px-2 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 hover:underline shrink-0 cursor-pointer"
                          >
                            Change
                          </button>
                        </div>
                      ) : (
                        <div className="max-h-44 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] divide-y divide-[var(--line)]">
                          {(() => {
                            const all = attendeesData?.registrations ?? [];
                            const q = attendeePickerSearch.trim().toLowerCase();
                            const matched = q
                              ? all.filter((r) => {
                                  const ext = r as unknown as { teamName?: string | null; user?: { rollNumber?: string } | null };
                                  const name = r.participantName || r.user?.name || '';
                                  const roll = r.participantRollNumber || ext.user?.rollNumber || '';
                                  const team = ext.teamName || ((r.formAnswers as Record<string, unknown>)?.teamName as string) || '';
                                  return (
                                    name.toLowerCase().includes(q) ||
                                    roll.toLowerCase().includes(q) ||
                                    team.toLowerCase().includes(q)
                                  );
                                })
                              : all;

                            if (matched.length === 0) {
                              return (
                                <div className="p-4 text-center text-xs text-[var(--ink-soft)]">
                                  {all.length === 0
                                    ? 'No registered attendees found for this event yet. You can use Manual Entry.'
                                    : 'No attendees matching your search.'}
                                </div>
                              );
                            }

                            return matched.map((reg) => {
                              const ext = reg as unknown as {
                                teamName?: string | null;
                                user?: { rollNumber?: string; department?: { name?: string } } | null;
                              };
                              const answers = (reg.formAnswers || {}) as Record<string, unknown>;
                              const isTeam = Boolean(ext.teamName || answers.teamName);
                              const displayName =
                                ext.teamName ||
                                (answers.teamName as string) ||
                                reg.participantName ||
                                reg.user?.name ||
                                'Participant';
                              const roll = reg.participantRollNumber || ext.user?.rollNumber;

                              return (
                                <button
                                  key={reg.id}
                                  type="button"
                                  onClick={() => handleSelectAttendeeForWinner(reg)}
                                  className="w-full p-2.5 text-left hover:bg-[var(--primary-soft)]/50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      {isTeam && (
                                        <Users className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                      )}
                                      <span className="text-xs font-bold text-[var(--ink)] truncate">
                                        {displayName}
                                      </span>
                                      {isTeam && (
                                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold border border-amber-500/20">
                                          Team
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[var(--ink-soft)] truncate">
                                      {[roll, reg.participantCollegeName].filter(Boolean).join(' • ')}
                                    </p>
                                  </div>
                                  <span className="text-[11px] font-bold text-[var(--primary)] hover:underline shrink-0">
                                    Select
                                  </span>
                                </button>
                              );
                            });
                          })()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                          Winner / Team Name *
                        </label>
                        <input
                          type="text"
                          value={winnerName}
                          onChange={(e) => setWinnerName(e.target.value)}
                          placeholder="e.g. Team CodeCrafters or Alex Morgan"
                          className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                          required
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                            Roll Number / ID (Optional)
                          </label>
                          <input
                            type="text"
                            value={winnerRollNumber}
                            onChange={(e) => setWinnerRollNumber(e.target.value)}
                            placeholder="e.g. 21761A0501"
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                            College / Institution (Optional)
                          </label>
                          <input
                            type="text"
                            value={winnerCollegeName}
                            onChange={(e) => setWinnerCollegeName(e.target.value)}
                            placeholder="e.g. LBRCE Campus"
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Prize & Certification Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                      Prize / Award (Given by Manager)
                    </label>
                    <input
                      type="text"
                      value={winnerPrize}
                      onChange={(e) => setWinnerPrize(e.target.value)}
                      placeholder="e.g. ₹10,000 Cash Prize + Trophy"
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                      Certificate / Honor Issued (Optional)
                    </label>
                    <input
                      type="text"
                      value={winnerCertificateTitle}
                      onChange={(e) => setWinnerCertificateTitle(e.target.value)}
                      placeholder="e.g. Certificate of Excellence"
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                    Citation / Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={winnerDescription}
                    onChange={(e) => setWinnerDescription(e.target.value)}
                    placeholder="Brief citation or reason for recognition..."
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-soft)]/60 focus:border-[var(--primary)] focus:outline-hidden resize-none"
                  />
                </div>

                {/* 4. Winner Photo Upload with Drag & Drop & Copy-Paste */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[var(--ink)]">
                      Winner Photo (Drag & Drop, Browse, or Paste)
                    </label>
                    <button
                      type="button"
                      onClick={handleWinnerPhotoPasteFromClipboard}
                      disabled={winnerPhotoUploading}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 rounded-lg border border-amber-500/30 transition-colors cursor-pointer disabled:opacity-50"
                      title="Paste image directly from clipboard (Ctrl+V)"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>Paste Photo (Ctrl+V)</span>
                    </button>
                  </div>

                  {winnerPhotoUrl ? (
                    <div className="relative rounded-2xl overflow-hidden border border-[var(--line)] aspect-video bg-[var(--surface)] group">
                      <img
                        src={winnerPhotoUrl}
                        alt="Winner Preview"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleWinnerPhotoPasteFromClipboard}
                          disabled={winnerPhotoUploading}
                          className="p-2 bg-[var(--surface)]/90 hover:bg-[var(--surface)] text-amber-600 dark:text-amber-400 rounded-full transition shadow-md cursor-pointer border border-[var(--line)]"
                          title="Replace photo with image from clipboard (Ctrl+V)"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (winnerPhotoPublicId) {
                              try {
                                await deleteWinnerPhoto(eventId, winnerPhotoPublicId);
                              } catch (e) {
                                console.warn('Failed to delete winner photo asset:', e);
                              }
                            }
                            setWinnerPhotoUrl('');
                            setWinnerPhotoPublicId('');
                          }}
                          className="p-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full transition shadow-md cursor-pointer"
                          title="Remove Winner Photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      tabIndex={0}
                      onPaste={handleWinnerPhotoPaste}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsWinnerPhotoDragging(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        setIsWinnerPhotoDragging(false);
                      }}
                      onDrop={async (e) => {
                        e.preventDefault();
                        setIsWinnerPhotoDragging(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) await handleWinnerPhotoUploadFile(file);
                      }}
                      className={`relative rounded-2xl border-2 border-dashed p-4 text-center transition-all focus:outline-hidden focus:border-amber-500 ${
                        isWinnerPhotoDragging
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-[var(--line)] hover:border-amber-500/50 bg-[var(--surface)]'
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) await handleWinnerPhotoUploadFile(file);
                          e.target.value = '';
                        }}
                        disabled={winnerPhotoUploading}
                        id="winner-photo-input"
                        className="hidden"
                      />
                      <label htmlFor="winner-photo-input" className="cursor-pointer block space-y-1.5">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
                          {winnerPhotoUploading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <Upload className="w-5 h-5" />
                          )}
                        </div>
                        <p className="text-xs font-bold text-[var(--ink)]">
                          {winnerPhotoUploading
                            ? 'Uploading winner photo...'
                            : isWinnerPhotoDragging
                            ? 'Drop photo here'
                            : 'Drag & drop winner photo, click to browse, or paste with Ctrl+V'}
                        </p>
                        <p className="text-[11px] text-[var(--ink-soft)]">
                          Upload certificate ceremony or podium photo.
                        </p>
                      </label>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            handleWinnerPhotoPasteFromClipboard();
                          }}
                          disabled={winnerPhotoUploading}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[var(--surface)] hover:bg-amber-500/10 border border-[var(--line)] hover:border-amber-500 text-[11px] font-bold text-[var(--ink)] rounded-lg transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Paste from Clipboard (Ctrl+V)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer Actions */}
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => setWinnerModalOpen(false)}
                    className="px-4 py-2 border border-[var(--line)] text-xs font-bold text-[var(--ink)] rounded-xl hover:bg-[var(--bg)] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveWinner}
                    disabled={savingWinner || winnerPhotoUploading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingWinner ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{editingWinner ? 'Update Winner' : 'Save Winner'}</span>
                  </button>
                </div>
              </div>
            </Modal>

            {/* Section 4: Attendees / Registrations Section */}
            <div
              ref={attendeesTopRef}
              className="scroll-mt-24 [overflow-anchor:none] rounded-2xl sm:rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 shadow-xs"
            >
              <div className="space-y-3 border-b border-[var(--line)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Users className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[var(--ink)]">
                      Event Attendees
                    </h2>
                    <p className="text-xs text-[var(--ink-soft)] truncate sm:whitespace-normal">
                      Registered campus students, cross-college attendees, and external guests
                    </p>
                  </div>
                </div>

                {/* Compact row: Registered / Capacity progress + Export CSV */}
                {(() => {
                  const totalRegistered = attendeesData?.total || 0;
                  const capacity = event.capacity || 0;
                  const fillPct = capacity > 0 ? Math.min(100, Math.round((totalRegistered / capacity) * 100)) : 0;
                  return (
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                          <span className="whitespace-nowrap">
                            {capacity > 0
                              ? `${totalRegistered} / ${capacity} registered`
                              : `${totalRegistered} registered`}
                          </span>
                        </div>
                        {capacity > 0 && (
                          <div
                            className="h-1.5 w-full max-w-[220px] rounded-full bg-[var(--line)] overflow-hidden"
                            role="progressbar"
                            aria-valuenow={totalRegistered}
                            aria-valuemin={0}
                            aria-valuemax={capacity}
                          >
                            <div
                              className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                              style={{ width: `${fillPct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={isExporting}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--primary-soft)]/60 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                      >
                        <Download className={`w-3.5 h-3.5 ${isExporting ? 'animate-bounce' : ''}`} />
                        <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* Horizontally Scrollable Participant Type Filters */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <span className="text-xs font-bold text-[var(--ink-soft)] flex items-center gap-1 mr-1 shrink-0 whitespace-nowrap">
                  <Filter className="w-3.5 h-3.5" /> Filter:
                </span>
                {(['ALL', 'STUDENT', 'EXTERNAL'] as const).map((type) => {
                  const isActive = participantTypeFilter === type;
                  const label = type === 'ALL' ? 'All' : type === 'STUDENT' ? 'Students' : 'External Guests';
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setParticipantTypeFilter(type);
                        setAttendeePage(1);
                        setExpandedAttendeeId(null);
                      }}
                      className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--primary)] text-white shadow-xs'
                          : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:bg-[var(--primary-soft)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Search Input + Refresh Button above the list */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-soft)]" />
                  <input
                    type="text"
                    value={attendeeSearch}
                    onChange={(e) => {
                      setAttendeeSearch(e.target.value);
                      setAttendeePage(1);
                    }}
                    placeholder="Search by name, email, roll no, or college..."
                    aria-label="Search attendees"
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] pl-9 pr-9 py-2 text-xs font-medium text-[var(--ink)] placeholder:text-[var(--ink-soft)]/70 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 transition-all"
                  />
                  {attendeeSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttendeeSearch('');
                        setAttendeePage(1);
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => refetchAttendees()}
                  disabled={attendeesFetching}
                  aria-label="Refresh attendees"
                  title="Refresh attendees"
                  className="inline-flex h-9 w-9 sm:w-auto sm:px-3 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-xs font-bold text-[var(--ink)] hover:bg-[var(--primary-soft)]/60 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${attendeesFetching ? 'animate-spin text-[var(--primary)]' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>

              {attendeesLoading ? (
                <div className="py-8 text-center text-[var(--ink-soft)]">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[var(--primary)]" />
                  <p className="text-xs font-semibold">Loading attendee list...</p>
                </div>
              ) : attendeesError ? (
                <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-2xl flex items-center justify-between text-rose-700 dark:text-rose-300 text-xs">
                  <span>Failed to load attendee registrations.</span>
                  <button
                    onClick={() => refetchAttendees()}
                    className="underline font-bold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : !attendeesData?.registrations || attendeesData.registrations.length === 0 ? (
                <div className="py-8 text-center text-[var(--ink-soft)] text-xs font-medium">
                  {participantTypeFilter === 'ALL'
                    ? 'No attendees have registered for this event yet.'
                    : `No ${participantTypeFilter.toLowerCase()} attendees found.`}
                </div>
              ) : filteredRegistrations.length === 0 ? (
                <div className="py-8 text-center text-[var(--ink-soft)] text-xs font-medium">
                  No attendees found.
                </div>
              ) : (() => {
                const formatRegisteredDate = (dateStr?: string | null) => {
                  if (!dateStr) return '—';
                  const d = new Date(dateStr);
                  if (isNaN(d.getTime())) return '—';
                  return d.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  });
                };

                return (
                  <div className="space-y-4">
                      {/* Mobile (≤767px): Stacked Expandable Card List */}
                      <div className="md:hidden space-y-2.5">
                        {paginatedRegistrations.map((reg) => {
                            const ext = reg as unknown as {
                              participantPhone?: string | null;
                              teamName?: string | null;
                              team?: { name?: string | null } | null;
                              externalParticipant?: { phone?: string | null } | null;
                              user?: { phone?: string | null; rollNumber?: string | null } | null;
                            };
                            const answers = (reg.formAnswers || {}) as Record<string, unknown>;
                            const teamLeader = (
                              answers.teamLeader && typeof answers.teamLeader === 'object'
                                ? answers.teamLeader
                                : {}
                            ) as Record<string, unknown>;
                            const teamMembers = Array.isArray(answers.teamMembers)
                              ? (answers.teamMembers as Array<Record<string, unknown>>)
                              : [];
                            const teamName =
                              ext.teamName ||
                              ext.team?.name ||
                              (typeof answers.teamName === 'string' && answers.teamName.trim()
                                ? answers.teamName.trim()
                                : null);
                            const isTeam = Boolean(
                              answers.isTeamRegistration ||
                                answers.registrationType === 'team' ||
                                teamMembers.length > 0 ||
                                teamName
                            );

                            const pickStr = (...vals: unknown[]) => {
                              for (const v of vals) {
                                if (typeof v === 'string' && v.trim()) return v.trim();
                              }
                              return null;
                            };

                            const displayName =
                              pickStr(reg.participantName, reg.user?.name, teamLeader.name) ||
                              'Anonymous Attendee';
                            const displayEmail =
                              pickStr(reg.participantEmail, reg.user?.email, teamLeader.email) || '—';
                            const isExternal = reg.participantType === 'EXTERNAL';
                            const phone =
                              pickStr(
                                ext.participantPhone,
                                ext.user?.phone,
                                ext.externalParticipant?.phone,
                                answers.phone,
                                teamLeader.phone
                              ) || '—';
                            const rollNumber =
                              pickStr(
                                reg.participantRollNumber,
                                ext.user?.rollNumber,
                                teamLeader.rollNumber
                              ) || '—';
                            const collegeName =
                              pickStr(
                                reg.participantCollegeName,
                                teamLeader.collegeName,
                                teamLeader.institutionName
                              ) || (isExternal ? 'Guest / External' : 'Campus Student');
                            const isExpanded = expandedAttendeeId === reg.id;

                            return (
                              <div
                                key={reg.id}
                                className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/60 transition-colors overflow-hidden"
                              >
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() =>
                                    setExpandedAttendeeId((prev) => (prev === reg.id ? null : reg.id))
                                  }
                                  className="w-full p-3.5 text-left cursor-pointer"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="font-bold text-sm text-[var(--ink)] truncate">
                                        {displayName}
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {isTeam ? (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/25 whitespace-nowrap">
                                            Team
                                          </span>
                                        ) : (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
                                            Individual
                                          </span>
                                        )}
                                        <ChevronDown
                                          className={`w-4 h-4 text-[var(--ink-soft)] transition-transform ${
                                            isExpanded ? 'rotate-180' : ''
                                          }`}
                                        />
                                      </div>
                                    </div>

                                    <p
                                      className={`text-xs text-[var(--ink-soft)] ${
                                        isExpanded ? 'break-all' : 'truncate'
                                      }`}
                                    >
                                      {displayEmail}
                                    </p>

                                    {teamName && (
                                      <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] max-w-full">
                                          <Users className="w-3 h-3 text-[var(--primary)] shrink-0" />
                                          <span className="truncate">{teamName}</span>
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </button>

                                {isExpanded && (
                                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--line)]/70 space-y-3 text-xs">
                                    {isTeam ? (
                                      <>
                                        {/* Team Lead Section */}
                                        <div className="space-y-2">
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                                            Team Lead
                                          </p>
                                          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)]/70 p-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                                            <div className="min-w-0 col-span-2">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                Name
                                              </p>
                                              <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                {displayName}
                                              </p>
                                            </div>
                                            <div className="min-w-0 col-span-2">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                Email
                                              </p>
                                              <p className="font-medium text-[var(--ink)] break-all mt-0.5">
                                                {displayEmail}
                                              </p>
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                Phone
                                              </p>
                                              <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                {phone}
                                              </p>
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                Roll Number
                                              </p>
                                              <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                {rollNumber}
                                              </p>
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                College
                                              </p>
                                              <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                {collegeName}
                                              </p>
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                Registered At
                                              </p>
                                              <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                {formatRegisteredDate(reg.registeredAt)}
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Team Members Section */}
                                        <div className="space-y-2">
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                            Team Members ({teamMembers.length})
                                          </p>
                                          {teamMembers.length === 0 ? (
                                            <p className="text-[11px] text-[var(--ink-soft)] italic">
                                              No additional team members listed.
                                            </p>
                                          ) : (
                                            <div className="space-y-2">
                                              {teamMembers.map((member, mIdx) => {
                                                const mName = pickStr(member?.name) || '—';
                                                const mEmail = pickStr(member?.email) || '—';
                                                const mPhone = pickStr(member?.phone) || '—';
                                                const mRoll = pickStr(member?.rollNumber) || '—';
                                                const mCollege =
                                                  pickStr(member?.collegeName, member?.institutionName) ||
                                                  '—';
                                                return (
                                                  <div
                                                    key={`${reg.id}-member-${mIdx}`}
                                                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)]/50 p-2.5 space-y-2"
                                                  >
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                                                      Member {mIdx + 1}
                                                    </p>
                                                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                                                      <div className="min-w-0 col-span-2">
                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                          Name
                                                        </p>
                                                        <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                          {mName}
                                                        </p>
                                                      </div>
                                                      <div className="min-w-0 col-span-2">
                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                          Email
                                                        </p>
                                                        <p className="font-medium text-[var(--ink)] break-all mt-0.5">
                                                          {mEmail}
                                                        </p>
                                                      </div>
                                                      <div className="min-w-0">
                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                          Phone
                                                        </p>
                                                        <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                          {mPhone}
                                                        </p>
                                                      </div>
                                                      <div className="min-w-0">
                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                          Roll Number
                                                        </p>
                                                        <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                          {mRoll}
                                                        </p>
                                                      </div>
                                                      <div className="min-w-0 col-span-2">
                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                          College
                                                        </p>
                                                        <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                                          {mCollege}
                                                        </p>
                                                      </div>
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      </>
                                    ) : (
                                      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                                        <div className="min-w-0">
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                            Phone
                                          </p>
                                          <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                            {phone}
                                          </p>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                            Roll Number
                                          </p>
                                          <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                            {rollNumber}
                                          </p>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                            College
                                          </p>
                                          <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                            {collegeName}
                                          </p>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                            Registered At
                                          </p>
                                          <p className="font-medium text-[var(--ink)] break-words mt-0.5">
                                            {formatRegisteredDate(reg.registeredAt)}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop (≥768px): Table Layout */}
                        <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--line)]">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-[var(--line)] bg-[var(--bg)]/50 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                <th className="py-3 px-4">Attendee</th>
                                <th className="py-3 px-4">Type</th>
                                <th className="py-3 px-4">Roll No</th>
                                <th className="py-3 px-4">Email</th>
                                <th className="py-3 px-4">College</th>
                                <th className="py-3 px-4">Registered Date</th>
                                <th className="py-3 px-4">Payment & Status</th>
                                <th className="py-3 px-3 w-10" aria-label="Expand team" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--line)]/50">
                              {paginatedRegistrations.map((reg) => {
                                const ext = reg as unknown as {
                                  participantPhone?: string | null;
                                  teamName?: string | null;
                                  team?: { name?: string | null } | null;
                                  externalParticipant?: { phone?: string | null } | null;
                                  user?: { phone?: string | null; rollNumber?: string | null } | null;
                                };
                                const answers = (reg.formAnswers || {}) as Record<string, unknown>;
                                const teamLeader = (
                                  answers.teamLeader && typeof answers.teamLeader === 'object'
                                    ? answers.teamLeader
                                    : {}
                                ) as Record<string, unknown>;
                                const teamMembers = Array.isArray(answers.teamMembers)
                                  ? (answers.teamMembers as Array<Record<string, unknown>>)
                                  : [];
                                const pickStr = (...vals: unknown[]) => {
                                  for (const v of vals) {
                                    if (typeof v === 'string' && v.trim()) return v.trim();
                                  }
                                  return null;
                                };

                                const teamName =
                                  pickStr(ext.teamName, ext.team?.name, answers.teamName) || null;
                                const isTeam = Boolean(
                                  answers.isTeamRegistration ||
                                    answers.registrationType === 'team' ||
                                    teamMembers.length > 0 ||
                                    teamName
                                );

                                const displayName =
                                  pickStr(reg.participantName, reg.user?.name, teamLeader.name) ||
                                  'Anonymous Attendee';
                                const displayInitials = displayName.slice(0, 2).toUpperCase();
                                const displayEmail =
                                  pickStr(reg.participantEmail, reg.user?.email, teamLeader.email) || '—';
                                const isExternal = reg.participantType === 'EXTERNAL';
                                const rollNumber =
                                  pickStr(
                                    reg.participantRollNumber,
                                    ext.user?.rollNumber,
                                    teamLeader.rollNumber
                                  ) || '—';
                                const collegeName =
                                  pickStr(
                                    reg.participantCollegeName,
                                    teamLeader.collegeName,
                                    teamLeader.institutionName
                                  ) || (isExternal ? 'Guest / External' : 'Campus Student');
                                const phone =
                                  pickStr(
                                    ext.participantPhone,
                                    ext.user?.phone,
                                    ext.externalParticipant?.phone,
                                    answers.phone,
                                    teamLeader.phone
                                  ) || '—';

                                const needle = attendeeSearch.trim().toLowerCase();
                                const doesMemberMatch = (member: Record<string, unknown>) => {
                                  if (!needle) return false;
                                  return [
                                    member?.name,
                                    member?.email,
                                    member?.rollNumber,
                                    member?.phone,
                                    member?.collegeName,
                                    member?.institutionName,
                                  ].some((v) => (typeof v === 'string' ? v : '').toLowerCase().includes(needle));
                                };
                                const anyMemberMatched = isTeam && needle.length > 0 && teamMembers.some(doesMemberMatch);
                                const isExpanded =
                                  isTeam && (Boolean(expandedDesktopTeamIds[reg.id]) || anyMemberMatched);

                                return (
                                  <React.Fragment key={reg.id}>
                                    <tr
                                      onClick={isTeam ? () => toggleDesktopTeamRow(reg.id) : undefined}
                                      className={`transition-colors text-[var(--ink)] ${
                                        isTeam
                                          ? 'cursor-pointer hover:bg-[var(--primary-soft)]/25'
                                          : 'hover:bg-[var(--primary-soft)]/10'
                                      } ${isExpanded ? 'bg-[var(--primary-soft)]/15' : ''}`}
                                    >
                                      <td className="py-3 px-4">
                                        <div className="flex items-center gap-3">
                                          {reg.user?.avatarUrl ? (
                                            <img
                                              src={reg.user.avatarUrl}
                                              alt={displayName}
                                              className="w-8 h-8 rounded-full object-cover border border-[var(--line)] shrink-0"
                                            />
                                          ) : (
                                            <div className="w-8 h-8 rounded-xl flex items-center justify-center font-display font-bold text-xs uppercase bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/20 shadow-xs shrink-0">
                                              {displayInitials}
                                            </div>
                                          )}
                                          <div className="min-w-0">
                                            <span className="font-bold block truncate max-w-[180px]">
                                              {displayName}
                                            </span>
                                            {isTeam && teamName && (
                                              <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-300 block truncate max-w-[180px]">
                                                {teamName} ({teamMembers.length + 1})
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-3 px-4">
                                        {isTeam ? (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/25 whitespace-nowrap">
                                            Team
                                          </span>
                                        ) : (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
                                            Individual
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-3 px-4 font-mono text-[var(--ink)] whitespace-nowrap">
                                        {rollNumber}
                                      </td>
                                      <td className="py-3 px-4 text-[var(--ink-soft)]">{displayEmail}</td>
                                      <td className="py-3 px-4 text-[var(--ink-soft)]">{collegeName}</td>
                                      <td className="py-3 px-4 text-[var(--ink-soft)] whitespace-nowrap">
                                        {formatRegisteredDate(reg.registeredAt)}
                                      </td>
                                      <td className="py-3 px-4">
                                        {reg.isUserDeleted ? (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
                                            User Deleted (Snapshot)
                                          </span>
                                        ) : reg.paymentTransaction ? (
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/20 whitespace-nowrap">
                                                Paid ₹{Number(reg.paymentTransaction.amount) || 0}
                                              </span>
                                              {reg.paymentTransaction.status === 'REFUNDED' && (
                                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-blue-500/20 text-blue-500 whitespace-nowrap">
                                                  Refunded
                                                </span>
                                              )}
                                            </div>
                                            {typeof reg.paymentTransaction.id === 'string' && (
                                              <div
                                                className="text-[9px] font-mono text-[var(--ink-soft)] truncate max-w-[120px]"
                                                title={reg.paymentTransaction.id}
                                              >
                                                Txn: {reg.paymentTransaction.id.slice(0, 8)}...
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                                            Confirmed (Free)
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-3 px-3 text-right">
                                        {isTeam && (
                                          <button
                                            type="button"
                                            aria-expanded={isExpanded}
                                            aria-label={isExpanded ? 'Collapse team details' : 'Expand team details'}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleDesktopTeamRow(reg.id);
                                            }}
                                            className="p-1.5 rounded-lg hover:bg-[var(--primary-soft)] text-[var(--ink-soft)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                                          >
                                            <ChevronDown
                                              className={`w-4 h-4 transition-transform duration-200 ${
                                                isExpanded ? 'rotate-180 text-[var(--primary)]' : ''
                                              }`}
                                            />
                                          </button>
                                        )}
                                      </td>
                                    </tr>

                                    {isTeam && isExpanded && (
                                      <tr className="bg-[var(--bg)]/50">
                                        <td colSpan={8} className="px-6 py-4">
                                          <div className="space-y-4 animate-in fade-in duration-200">
                                            {/* Expanded Header: Team Name & Total Member Count */}
                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line)]">
                                              <div className="flex items-center gap-2">
                                                <Users className="w-4 h-4 text-purple-600 dark:text-purple-300" />
                                                <span className="font-display text-sm font-bold text-[var(--ink)]">
                                                  {teamName || 'Team Registration'}
                                                </span>
                                              </div>
                                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20">
                                                Total Members: {teamMembers.length + 1} (1 Lead + {teamMembers.length} Members)
                                              </span>
                                            </div>

                                            {/* Team Lead */}
                                            <div className="space-y-2">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                                                Team Lead
                                              </p>
                                              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 grid grid-cols-5 gap-4">
                                                <div>
                                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">Name</p>
                                                  <p className="font-semibold text-[var(--ink)] mt-0.5">{displayName}</p>
                                                </div>
                                                <div>
                                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">Email</p>
                                                  <p className="font-medium text-[var(--ink)] break-all mt-0.5">{displayEmail}</p>
                                                </div>
                                                <div>
                                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">Roll No</p>
                                                  <p className="font-mono text-[var(--ink)] mt-0.5">{rollNumber}</p>
                                                </div>
                                                <div>
                                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">College</p>
                                                  <p className="font-medium text-[var(--ink)] mt-0.5">{collegeName}</p>
                                                </div>
                                                <div>
                                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">Phone</p>
                                                  <p className="font-medium text-[var(--ink)] mt-0.5">{phone}</p>
                                                </div>
                                              </div>
                                            </div>

                                            {/* Team Members */}
                                            <div className="space-y-2">
                                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                Team Members ({teamMembers.length})
                                              </p>
                                              {teamMembers.length === 0 ? (
                                                <p className="text-xs text-[var(--ink-soft)] italic">
                                                  No additional team members listed.
                                                </p>
                                              ) : (
                                                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                                                  <table className="w-full text-left text-xs">
                                                    <thead>
                                                      <tr className="border-b border-[var(--line)] bg-[var(--bg)]/40 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
                                                        <th className="py-2 px-3">Member</th>
                                                        <th className="py-2 px-3">Name</th>
                                                        <th className="py-2 px-3">Email</th>
                                                        <th className="py-2 px-3">Roll No</th>
                                                        <th className="py-2 px-3">College</th>
                                                        <th className="py-2 px-3">Phone</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-[var(--line)]/50">
                                                      {teamMembers.map((member, mIdx) => {
                                                        const mName = pickStr(member?.name) || '—';
                                                        const mEmail = pickStr(member?.email) || '—';
                                                        const mRoll = pickStr(member?.rollNumber) || '—';
                                                        const mCollege =
                                                          pickStr(member?.collegeName, member?.institutionName) || '—';
                                                        const mPhone = pickStr(member?.phone) || '—';
                                                        const isMatchedMember = doesMemberMatch(member);

                                                        return (
                                                          <tr
                                                            key={`${reg.id}-desktop-member-${mIdx}`}
                                                            className={
                                                              isMatchedMember
                                                                ? 'bg-purple-500/10 dark:bg-purple-500/20'
                                                                : ''
                                                            }
                                                          >
                                                            <td className="py-2 px-3 font-bold text-[var(--primary)] whitespace-nowrap">
                                                              Member {mIdx + 1}
                                                            </td>
                                                            <td className="py-2 px-3 font-semibold text-[var(--ink)]">
                                                              {mName}
                                                            </td>
                                                            <td className="py-2 px-3 text-[var(--ink-soft)]">
                                                              {mEmail}
                                                            </td>
                                                            <td className="py-2 px-3 font-mono text-[var(--ink)] whitespace-nowrap">
                                                              {mRoll}
                                                            </td>
                                                            <td className="py-2 px-3 text-[var(--ink-soft)]">
                                                              {mCollege}
                                                            </td>
                                                            <td className="py-2 px-3 text-[var(--ink-soft)] whitespace-nowrap">
                                                              {mPhone}
                                                            </td>
                                                          </tr>
                                                        );
                                                      })}
                                                    </tbody>
                                                  </table>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                    {/* Attendees Pagination (sticky at bottom on mobile) */}
                    {totalFilteredPages > 1 && (
                      <div className="sticky bottom-2 z-10 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-md px-3.5 py-2.5 shadow-sm md:static md:rounded-none md:border-0 md:border-t md:bg-transparent md:px-0 md:py-0 md:pt-3 md:shadow-none md:backdrop-blur-none">
                        <span className="text-xs font-medium text-[var(--ink-soft)]">
                          Page {attendeePage} of {totalFilteredPages}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={attendeePage <= 1}
                            onClick={(e) => {
                              e.preventDefault();
                              shouldScrollAttendeesOnPageChange.current = true;
                              setAttendeePage((p) => Math.max(1, p - 1));
                              setExpandedAttendeeId(null);
                            }}
                            aria-label="Previous attendees page"
                            className="p-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--primary-soft)]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={attendeePage >= totalFilteredPages}
                            onClick={(e) => {
                              e.preventDefault();
                              shouldScrollAttendeesOnPageChange.current = true;
                              setAttendeePage((p) => p + 1);
                              setExpandedAttendeeId(null);
                            }}
                            aria-label="Next attendees page"
                            className="p-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--primary-soft)]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* SECTION 5: EVENT CERTIFICATES */}
        <EventCertificatesSection
          slug={slug}
          clubId={clubId}
          eventId={eventId}
          eventTitle={event?.title}
        />

        {/* Modal: Cancel Event */}
        <Modal
          isOpen={isCancelModalOpen}
          onClose={() => !cancelEventMutation.isPending && setIsCancelModalOpen(false)}
          title="Cancel Event"
        >
          <div className="space-y-4">
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3 text-amber-700 dark:text-amber-300 text-xs">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
              <span>
                Are you sure you want to cancel &quot;{event?.title}&quot;? The event status will change to CANCELLED on public listings.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={cancelEventMutation.isPending}
                onClick={() => setIsCancelModalOpen(false)}
                className="px-4 py-2 bg-[var(--surface)] border border-[var(--line)] hover:bg-[var(--primary-soft)]/60 text-[var(--ink-soft)] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                No, Keep Event
              </button>
              <button
                type="button"
                disabled={cancelEventMutation.isPending}
                onClick={handleCancelEvent}
                className="inline-flex min-h-10 items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {cancelEventMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>Yes, Cancel Event</span>
                )}
              </button>
            </div>
          </div>
        </Modal>

        {/* Modal: Delete Event */}
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => !deleteEventMutation.isPending && setIsDeleteModalOpen(false)}
          title="Permanently Delete Event"
        >
          <div className="space-y-4">
            <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-2xl flex items-start gap-3 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500 mt-0.5" />
              <div>
                <p className="font-bold text-sm text-rose-800 dark:text-rose-200 mb-1">
                  Warning: Permanent Deletion
                </p>
                <p>
                  Deleting &quot;{event?.title}&quot; will permanently remove this event and all associated cover & gallery photos. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleteEventMutation.isPending}
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-[var(--surface)] border border-[var(--line)] hover:bg-[var(--primary-soft)]/60 text-[var(--ink-soft)] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteEventMutation.isPending}
                onClick={handleDeleteEvent}
                className="inline-flex min-h-10 items-center gap-2 px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deleteEventMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>Delete Permanently</span>
                )}
              </button>
            </div>
          </div>
        </Modal>

        {/* Modal: Confirm Visibility Change */}
        <Modal
          isOpen={isVisibilityConfirmOpen}
          onClose={() => !updateEventMutation.isPending && setIsVisibilityConfirmOpen(false)}
          title={
            visibility === 'PUBLIC'
              ? 'Make Event Public?'
              : 'Restrict Event to College Only?'
          }
        >
          <div className="space-y-4">
            <div
              className={`p-4 rounded-2xl flex items-start gap-3 text-xs border ${
                visibility === 'PUBLIC'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
              }`}
            >
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  visibility === 'PUBLIC' ? 'text-emerald-500' : 'text-amber-500'
                }`}
              />
              <div className="space-y-2">
                <p className="font-bold text-sm">
                  {visibility === 'PUBLIC'
                    ? 'Confirm Visibility Change: College Only → Public Event'
                    : 'Confirm Visibility Change: Public Event → College Only'}
                </p>
                {visibility === 'PUBLIC' ? (
                  <p className="leading-relaxed">
                    You are changing <strong>&quot;{event?.title}&quot;</strong> to a{' '}
                    <strong>Public Event</strong>. Students from other partner colleges and external participants (via email OTP) will become eligible to discover and register for this event.
                  </p>
                ) : (
                  <p className="leading-relaxed">
                    You are changing <strong>&quot;{event?.title}&quot;</strong> to{' '}
                    <strong>College Only</strong>. New cross-college student registrations and external guest registrations will no longer be accepted. Existing registrations will remain intact and will not be deleted.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={updateEventMutation.isPending}
                onClick={() => setIsVisibilityConfirmOpen(false)}
                className="px-4 py-2 bg-[var(--surface)] border border-[var(--line)] hover:bg-[var(--primary-soft)]/60 text-[var(--ink-soft)] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateEventMutation.isPending}
                onClick={doSaveEvent}
                className={`inline-flex min-h-10 items-center gap-2 px-5 py-2 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer ${
                  visibility === 'PUBLIC'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                {updateEventMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>
                    {visibility === 'PUBLIC'
                      ? 'Yes, Make Public'
                      : 'Yes, Restrict to College'}
                  </span>
                )}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </ManagerLayout>
  );
}

export default ManagerEventDetailClient;
