import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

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
  lastEditedAt?: Date;
}

export interface ResumeDocument extends Document {
  userId: Types.ObjectId;
  originalFileName: string;
  storedFileName: string;
  fileType: ResumeFileType;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  extractedText: string;
  parsedData: ResumeParsedData;
  parsingStatus: ParsingStatus;
  parsingError?: string;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeResumeSummary {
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

export interface SafeResumeDetail extends SafeResumeSummary {
  extractedTextPreview: string;
  parsedData: Omit<ResumeParsedData, 'lastEditedAt'> & {
    lastEditedAt?: string;
  };
}

const personalInfoSchema = new Schema<ResumePersonalInfo>(
  {
    fullName: { type: String, trim: true, maxlength: 120 },
    email: { type: String, trim: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    location: { type: String, trim: true, maxlength: 120 },
    linkedinUrl: { type: String, trim: true, maxlength: 300 },
    githubUrl: { type: String, trim: true, maxlength: 300 },
    portfolioUrl: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false },
);

const educationItemSchema = new Schema<ResumeEducationItem>(
  {
    institution: { type: String, trim: true, maxlength: 200 },
    degree: { type: String, trim: true, maxlength: 160 },
    fieldOfStudy: { type: String, trim: true, maxlength: 160 },
    startYear: { type: String, trim: true, maxlength: 20 },
    endYear: { type: String, trim: true, maxlength: 20 },
    grade: { type: String, trim: true, maxlength: 40 },
  },
  { _id: false },
);

const experienceItemSchema = new Schema<ResumeExperienceItem>(
  {
    organization: { type: String, trim: true, maxlength: 200 },
    role: { type: String, trim: true, maxlength: 160 },
    duration: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 2500 },
  },
  { _id: false },
);

const projectItemSchema = new Schema<ResumeProjectItem>(
  {
    name: { type: String, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 2500 },
    technologies: { type: [String], default: [] },
  },
  { _id: false },
);

const skillsSchema = new Schema<ResumeSkills>(
  {
    languages: { type: [String], default: [] },
    frameworks: { type: [String], default: [] },
    libraries: { type: [String], default: [] },
    databases: { type: [String], default: [] },
    tools: { type: [String], default: [] },
    other: { type: [String], default: [] },
  },
  { _id: false },
);

const confidenceSchema = new Schema<ResumeExtractionConfidence>(
  {
    overall: { type: Number, min: 0, max: 1 },
    personalInfo: { type: Number, min: 0, max: 1 },
    education: { type: Number, min: 0, max: 1 },
    experience: { type: Number, min: 0, max: 1 },
    projects: { type: Number, min: 0, max: 1 },
    skills: { type: Number, min: 0, max: 1 },
  },
  { _id: false },
);

const parsedDataSchema = new Schema<ResumeParsedData>(
  {
    personalInfo: { type: personalInfoSchema, default: () => ({}) },
    education: { type: [educationItemSchema], default: [] },
    experience: { type: [experienceItemSchema], default: [] },
    projects: { type: [projectItemSchema], default: [] },
    skills: {
      type: skillsSchema,
      default: () => ({
        languages: [],
        frameworks: [],
        libraries: [],
        databases: [],
        tools: [],
        other: [],
      }),
    },
    confidence: { type: confidenceSchema },
    isManuallyEdited: { type: Boolean, default: false },
    lastEditedAt: { type: Date },
  },
  { _id: false },
);

const resumeSchema = new Schema<ResumeDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storedFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    fileType: {
      type: String,
      enum: ['pdf', 'docx'],
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 1,
    },
    storageKey: {
      type: String,
      required: true,
      select: false,
    },
    extractedText: {
      type: String,
      default: '',
    },
    parsedData: {
      type: parsedDataSchema,
      default: () => ({
        personalInfo: {},
        education: [],
        experience: [],
        projects: [],
        skills: {
          languages: [],
          frameworks: [],
          libraries: [],
          databases: [],
          tools: [],
          other: [],
        },
        isManuallyEdited: false,
      }),
    },
    parsingStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    parsingError: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

resumeSchema.index({ userId: 1, createdAt: -1 });
resumeSchema.index({ userId: 1, isPrimary: 1 });

function countSkills(skills?: ResumeSkills): number {
  if (!skills) {
    return 0;
  }
  return (
    (skills.languages?.length ?? 0) +
    (skills.frameworks?.length ?? 0) +
    (skills.libraries?.length ?? 0) +
    (skills.databases?.length ?? 0) +
    (skills.tools?.length ?? 0) +
    (skills.other?.length ?? 0)
  );
}

export function toSafeResumeSummary(resume: ResumeDocument): SafeResumeSummary {
  return {
    id: resume._id.toString(),
    originalFileName: resume.originalFileName,
    fileType: resume.fileType,
    fileSize: resume.fileSize,
    parsingStatus: resume.parsingStatus,
    ...(resume.parsingError ? { parsingError: resume.parsingError } : {}),
    isPrimary: resume.isPrimary,
    isManuallyEdited: Boolean(resume.parsedData?.isManuallyEdited),
    ...(resume.parsedData?.confidence?.overall !== undefined
      ? { confidenceOverall: resume.parsedData.confidence.overall }
      : {}),
    skillsCount: countSkills(resume.parsedData?.skills),
    createdAt: resume.createdAt.toISOString(),
    updatedAt: resume.updatedAt.toISOString(),
  };
}

export function toSafeResumeDetail(resume: ResumeDocument): SafeResumeDetail {
  const summary = toSafeResumeSummary(resume);
  const text = resume.extractedText ?? '';
  const preview = text.length > 2000 ? `${text.slice(0, 2000)}...` : text;

  return {
    ...summary,
    extractedTextPreview: preview,
    parsedData: {
      personalInfo: resume.parsedData?.personalInfo ?? {},
      education: resume.parsedData?.education ?? [],
      experience: resume.parsedData?.experience ?? [],
      projects: resume.parsedData?.projects ?? [],
      skills: resume.parsedData?.skills ?? {
        languages: [],
        frameworks: [],
        libraries: [],
        databases: [],
        tools: [],
        other: [],
      },
      ...(resume.parsedData?.confidence
        ? { confidence: resume.parsedData.confidence }
        : {}),
      isManuallyEdited: Boolean(resume.parsedData?.isManuallyEdited),
      ...(resume.parsedData?.lastEditedAt
        ? { lastEditedAt: resume.parsedData.lastEditedAt.toISOString() }
        : {}),
    },
  };
}

export const ResumeModel: Model<ResumeDocument> =
  (mongoose.models.Resume as Model<ResumeDocument> | undefined) ??
  mongoose.model<ResumeDocument>('Resume', resumeSchema);
