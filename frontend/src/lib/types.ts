export type ProjectCategory = 'ai' | 'fullstack' | 'systems' | 'other';

export interface PublicSettingsDto {
  contactFormEnabled: boolean;
  maintenanceMode: boolean;
  openToWork: boolean;
  announcementText: string | null;
}

export interface TechnologyTagDto {
  name: string;
  slug: string;
  category: string;
  iconKey: string | null;
}

export interface TechnologyDto {
  id: string;
  name: string;
  slug: string;
  category: string;
  iconKey: string | null;
  projectCount: number;
}

export interface ProjectSummaryDto {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  summary: string;
  githubUrl: string | null;
  liveUrl: string | null;
  isFeatured: boolean;
  displayOrder: number;
  updatedAt: string;
  technologies: TechnologyTagDto[];
}

export interface ProjectDetailDto {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  summary: string;
  problemStatement: string;
  architectureNotes: string;
  tradeoffs: string;
  githubUrl: string | null;
  liveUrl: string | null;
  isFeatured: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
  technologies: TechnologyTagDto[];
}

export interface ExperienceDto {
  id: string;
  company: string;
  role: string;
  summary: string;
  startDate: string | null;
  endDate: string | null;
  displayOrder: number;
}

export interface EducationDto {
  id: string;
  institution: string;
  degree: string;
  score: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface CertificationDto {
  id: string;
  title: string;
  issuer: string;
  credentialUrl: string | null;
  issuedAt: string | null;
}

export interface ProfileDto {
  experience: ExperienceDto[];
  education: EducationDto[];
  certifications: CertificationDto[];
}

export interface SubmitContactRequest {
  name: string;
  email: string;
  message: string;
}

export interface ContactInquiryCreatedDto {
  id: string;
  status: string;
  createdAt: string;
}

export interface RecordResumeDownloadRequest {
  resumeVersion?: string;
  source?: string;
}

export interface ResumeDownloadCreatedDto {
  id: string;
  resumeVersion: string;
  source: string | null;
  downloadedAt: string;
}

export interface HealthCheckEntry {
  status: string;
  description: string | null;
  durationMs: number;
}

export interface HealthReportDto {
  status: string;
  totalDurationMs: number;
  checks: Record<string, HealthCheckEntry>;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

export type DataSource = 'live' | 'fallback';
