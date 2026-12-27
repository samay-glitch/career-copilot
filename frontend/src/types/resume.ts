export type ResumeFileType = 'pdf' | 'docx';
export type ParsingStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface ResumePersonalInfo {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
}

export interface ResumeEducationItem {
  institution?: string;
  degree?: string;
  fieldOfStudy?: string;
  startYear?: string;
  endYear?: string;
  grade?: string;
}

export interface ResumeExperienceItem {
  organization?: string;
  role?: string;
  duration?: string;
  description?: string;
}

export interface ResumeProjectItem {
  name?: string;
  description?: string;
  technologies: string[];
}

export interface ResumeSkills {
  languages: string[];
  frameworks: string[];
  libraries: string[];
  databases: string[];
  tools: string[];
  other: string[];
}

export interface ResumeExtractionConfidence {
  overall: number;
  personalInfo: number;
  education: number;
  experience: number;
  projects: number;
  skills: number;
}

export interface ResumeParsedData {
  personalInfo: ResumePersonalInfo;
  education: ResumeEducationItem[];
  experience: ResumeExperienceItem[];
  projects: ResumeProjectItem[];
  skills: ResumeSkills;
  confidence?: ResumeExtractionConfidence;
  isManuallyEdited: boolean;
  lastEditedAt?: string;
}

export interface ResumeSummary {
  id: string;
  originalFileName: string;
  fileType: ResumeFileType;
  fileSize: number;
  parsingStatus: ParsingStatus;
  parsingError?: string;
  isPrimary: boolean;
  isManuallyEdited: boolean;
  confidenceOverall?: number;
  skillsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeDetail extends ResumeSummary {
  extractedTextPreview: string;
  parsedData: ResumeParsedData;
}

export interface UpdateResumeAnalysisPayload {
  personalInfo?: ResumePersonalInfo;
  education?: ResumeEducationItem[];
  experience?: ResumeExperienceItem[];
  projects?: ResumeProjectItem[];
  skills?: ResumeSkills;
}
