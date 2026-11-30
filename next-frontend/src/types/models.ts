/**
 * Domain models matching the Prisma schema and Express backend serializers.
 */

export type UserRole = 'USER' | 'COLLEGE_ADMIN' | 'MANAGER' | 'ADMIN';
export type PlatformRole = 'SUPER_ADMIN' | 'PLATFORM_ADMIN';
export type ClubType = 'DEPARTMENTAL' | 'CENTRAL';
export type EventStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type EventRegistrationMode = 'INTERNAL' | 'EXTERNAL' | 'NONE';
export type FormFieldType = 'TEXT' | 'NUMBER' | 'TEXTAREA' | 'SELECT' | 'RADIO' | 'CHECKBOX';

export interface UserAvatar {
  url: string | null;
  publicId: string | null;
}

export interface College {
  id: string;
  name: string;
  slug: string;
  allowedEmailDomains?: string[];
  studentEmailFormat?: string | null;
  enforceInstitutionalEmail?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Department {
  id: string;
  collegeId?: string;
  name: string;
  shortCode?: string;
  code?: string;
  description?: string | null;
  clubCount?: number;
  clubs?: Club[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Club {
  id: string;
  collegeId?: string;
  name: string;
  code?: string;
  description?: string | null;
  clubType?: ClubType;
  isCentral?: boolean;
  category?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  coverImageUrl?: string | null;
  bannerUrl?: string | null;
  logoPublicId?: string | null;
  coverImagePublicId?: string | null;
  logo?: { url?: string | null; publicId?: string | null } | null;
  coverImage?: { url?: string | null; publicId?: string | null } | null;
  memberCount?: number;
  membersCount?: number;
  members?: Array<{ id: string; user?: Partial<User>; role?: string; joinedAt?: string }>;
  events?: Event[];
  _count?: { members?: number; events?: number };
  createdAt?: string;
  updatedAt?: string;
  departments?: Department[];
}

export interface Membership {
  id: string;
  collegeId: string;
  userId: string;
  clubId: string;
  role: 'MEMBER' | 'MANAGER' | 'ADMIN';
  createdAt?: string;
  club?: Club;
}

export interface User {
  id: string;
  collegeId: string;
  name: string;
  email: string;
  role: UserRole;
  rollNumber?: string | null;
  departmentId?: string | null;
  admissionYear?: number | null;
  phone?: string | null;
  gender?: string | null;
  yearOfStudy?: string | null;
  section?: string | null;
  isActive: boolean;
  claimedAt?: string | null;
  avatar?: UserAvatar | null;
  createdAt?: string;
  updatedAt?: string;
  memberships?: Membership[];
  department?: Department | null;
  college?: College | null;
  isManager?: boolean;
  isInvitedManager?: boolean;
  managedClubs?: Array<{ id: string; name: string; slug?: string; logoUrl?: string | null }>;
}

export interface PlatformAdmin {
  id: string;
  email: string;
  name: string;
  role: PlatformRole;
  isMfaEnabled?: boolean;
  createdAt?: string;
}

export interface CustomFormField {
  id: string;
  name?: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[]; // for SELECT, RADIO, CHECKBOX
}

export interface TeamSettings {
  enabled: boolean;
  minTeamSize: number;
  maxTeamSize: number;
  feeModel?: 'PER_TEAM' | 'PER_MEMBER';
  allowIndividual?: boolean;
}

export interface TeamMember {
  name: string;
  email: string;
  rollNumber?: string;
  institutionName?: string;
  phone?: string;
  isLeader?: boolean;
}

export interface TeamRegistrationPayload {
  isTeamRegistration: true;
  teamName: string;
  teamSize: number;
  teamLeader: TeamMember;
  teamMembers: TeamMember[];
}

export interface EventWinner {
  id: string;
  position: number;
  title: string;
  name: string;
  registrationId?: string;
  rollNumber?: string;
  department?: string;
  collegeName?: string;
  members?: Array<{ name: string; rollNumber?: string; email?: string }>;
  prize?: string;
  certificateTitle?: string;
  description?: string;
  photoUrl?: string;
  photoPublicId?: string;
}

export interface CustomFormDefinition {
  fields?: CustomFormField[];
  teamSettings?: TeamSettings | null;
  photosAlbumUrl?: string | null;
  winners?: EventWinner[];
}

export type EventVisibility = 'COLLEGE' | 'PUBLIC';

export interface Event {
  id: string;
  collegeId?: string;
  clubId?: string;
  title: string;
  description: string;
  venue?: string | null;
  location?: string | null;
  category?: string | null;
  startAt?: string;
  endAt?: string;
  startDate?: string;
  endDate?: string;
  date?: string;
  status?: EventStatus;
  registrationMode?: EventRegistrationMode;
  registrationUrl?: string | null;
  url?: string | null;
  formUrl?: string | null;
  link?: string | null;
  externalUrl?: string | null;
  registrationDeadline?: string | null;
  capacity?: number | null;
  registeredCount?: number;
  isPaid?: boolean;
  fee?: number;
  currency?: string;
  ticketPrice?: number | string | null;
  customFormDefinition?: CustomFormDefinition | null;
  photosAlbumUrl?: string | null;
  winners?: EventWinner[];
  coverImageUrl?: string | null;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  coverImage?: { url?: string | null; publicId?: string | null } | null;
  gallery?: Array<{ url: string; publicId?: string }>;
  createdAt?: string;
  updatedAt?: string;
  visibility?: EventVisibility;
  club?: Club;
  college?: College;
}

export type ParticipantType = 'STUDENT' | 'EXTERNAL';

export interface EventRegistration {
  id: string;
  collegeId: string;
  eventId: string;
  userId?: string | null;
  participantType?: ParticipantType;
  externalParticipantId?: string | null;
  homeCollegeId?: string | null;
  participantName?: string | null;
  participantEmail?: string | null;
  participantRollNumber?: string | null;
  participantCollegeName?: string | null;
  isUserDeleted?: boolean;
  registeredByRole?: string | null;
  formAnswers?: Record<string, unknown> | null;
  paymentTransactionId?: string | null;
  paymentTransaction?: {
    id: string;
    amount: number;
    currency: string;
    status: string;
    gatewayProvider?: string;
    createdAt?: string;
    refunds?: Array<{
      id: string;
      amount: number;
      status: string;
    }>;
  } | null;
  registeredAt: string;
  user?: User | null;
  event?: Event;
}

export type CertificateSource = 'INDIVIDUAL_UPLOAD' | 'BULK_UPLOAD' | 'GENERATED';
export type CertificateStatus = 'ISSUED' | 'REVOKED';
export type CertificateBatchStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'COMPLETED_WITH_ERRORS' | 'FAILED';

export interface EventCertificate {
  id: string;
  collegeId: string;
  eventId: string;
  userId: string;
  certificateNumber: string;
  certificatePublicId?: string | null;
  certificateUrl?: string | null;
  source: CertificateSource;
  status: CertificateStatus;
  issuedAt: string;
  issuedById?: string | null;
  revokedAt?: string | null;
  revokedById?: string | null;
  revocationReason?: string | null;
  metadata?: Record<string, unknown> | null;
  user?: Partial<User> | null;
  issuedBy?: Partial<User> | null;
  revokedBy?: Partial<User> | null;
  event?: Partial<Event> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlaceholderConfigItem {
  id?: string;
  placeholder: string;
  xPercent?: number;
  yPercent?: number;
  widthPercent?: number;
  fontSize?: number;
  font?: 'Helvetica' | 'HelveticaBold' | 'Times' | 'TimesBold' | 'Courier' | 'CourierBold';
  color?: string;
  align?: 'left' | 'center' | 'right';
  autoFit?: boolean;
  isMultiline?: boolean;
  // Legacy point fallback:
  x?: number;
  y?: number;
  size?: number;
}

export interface PredefinedTemplate {
  id: string;
  name: string;
  description: string;
  orientation: 'landscape' | 'portrait';
  aspectRatio: number;
  backgroundColor: string;
  primaryTextColor: string;
  defaultConfig: PlaceholderConfigItem[];
}

export interface EventCertificateTemplate {
  id: string;
  collegeId: string;
  eventId: string;
  templateName: string;
  templatePublicId: string;
  templateUrl: string;
  placeholderConfig: {
    page?: {
      width: number;
      height: number;
      orientation: 'landscape' | 'portrait';
    };
    predefinedTemplateId?: string | null;
    items?: PlaceholderConfigItem[];
  } | PlaceholderConfigItem[];
  isActive: boolean;
  createdAt?: string;
}

export interface CertificateBatch {
  id: string;
  collegeId: string;
  eventId: string;
  method: 'BULK_UPLOAD' | 'GENERATED';
  status: CertificateBatchStatus;
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  errorDetails?: Array<{ rollNumber?: string; filename?: string; studentName?: string; reason: string }> | null;
  createdAt?: string;
}

export interface EligibleStudentItem {
  registrationId: string;
  registeredAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    rollNumber?: string | null;
    department?: { name: string; shortCode: string } | null;
  };
  certificate?: {
    id: string;
    userId: string;
    certificateNumber: string;
    issuedAt: string;
  } | null;
  hasActiveCertificate: boolean;
}

export interface PublicCertificateVerification {
  valid: boolean;
  status?: CertificateStatus;
  certificateNumber: string;
  recipientName?: string;
  eventTitle?: string;
  collegeName?: string;
  issuedAt?: string;
  isRevoked?: boolean;
  revokedAt?: string | null;
  message?: string;
}


