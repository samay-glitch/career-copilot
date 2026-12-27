import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type JobType = 'internship' | 'full-time' | 'part-time' | 'contract' | 'other';
export type JobStatus = 'saved' | 'interested' | 'applied' | 'archived';

export interface JobExtractedRequirements {
  requiredSkills: string[];
  preferredSkills: string[];
  languages: string[];
  frameworksAndLibraries: string[];
  databases: string[];
  toolsAndPlatforms: string[];
  qualifications: string[];
  experienceRequirements: string[];
  responsibilities: string[];
  keywords: string[];
}

export interface JobDocument extends Document {
  userId: Types.ObjectId;
  title: string;
  company: string;
  location?: string;
  jobType: JobType;
  applicationUrl?: string;
  description: string;
  extractedRequirements: JobExtractedRequirements;
  status: JobStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeJobSummary {
  id: string;
  title: string;
  company: string;
  location?: string;
  jobType: JobType;
  applicationUrl?: string;
  status: JobStatus;
  requiredSkillsCount: number;
  preferredSkillsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SafeJobDetail extends SafeJobSummary {
  description: string;
  extractedRequirements: JobExtractedRequirements;
}

const extractedRequirementsSchema = new Schema<JobExtractedRequirements>(
  {
    requiredSkills: { type: [String], default: [] },
    preferredSkills: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    frameworksAndLibraries: { type: [String], default: [] },
    databases: { type: [String], default: [] },
    toolsAndPlatforms: { type: [String], default: [] },
    qualifications: { type: [String], default: [] },
    experienceRequirements: { type: [String], default: [] },
    responsibilities: { type: [String], default: [] },
    keywords: { type: [String], default: [] },
  },
  { _id: false },
);

const jobSchema = new Schema<JobDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    company: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    location: {
      type: String,
      trim: true,
      maxlength: 160,
    },
    jobType: {
      type: String,
      enum: ['internship', 'full-time', 'part-time', 'contract', 'other'],
      default: 'internship',
    },
    applicationUrl: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    description: {
      type: String,
      required: true,
      maxlength: 30000,
    },
    extractedRequirements: {
      type: extractedRequirementsSchema,
      default: () => ({
        requiredSkills: [],
        preferredSkills: [],
        languages: [],
        frameworksAndLibraries: [],
        databases: [],
        toolsAndPlatforms: [],
        qualifications: [],
        experienceRequirements: [],
        responsibilities: [],
        keywords: [],
      }),
    },
    status: {
      type: String,
      enum: ['saved', 'interested', 'applied', 'archived'],
      default: 'saved',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

jobSchema.index({ userId: 1, createdAt: -1 });
jobSchema.index({ userId: 1, status: 1 });

export function toSafeJobSummary(job: JobDocument): SafeJobSummary {
  return {
    id: job._id.toString(),
    title: job.title,
    company: job.company,
    ...(job.location ? { location: job.location } : {}),
    jobType: job.jobType,
    ...(job.applicationUrl ? { applicationUrl: job.applicationUrl } : {}),
    status: job.status,
    requiredSkillsCount: job.extractedRequirements?.requiredSkills?.length ?? 0,
    preferredSkillsCount: job.extractedRequirements?.preferredSkills?.length ?? 0,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

export function toSafeJobDetail(job: JobDocument): SafeJobDetail {
  return {
    ...toSafeJobSummary(job),
    description: job.description,
    extractedRequirements: {
      requiredSkills: job.extractedRequirements?.requiredSkills ?? [],
      preferredSkills: job.extractedRequirements?.preferredSkills ?? [],
      languages: job.extractedRequirements?.languages ?? [],
      frameworksAndLibraries: job.extractedRequirements?.frameworksAndLibraries ?? [],
      databases: job.extractedRequirements?.databases ?? [],
      toolsAndPlatforms: job.extractedRequirements?.toolsAndPlatforms ?? [],
      qualifications: job.extractedRequirements?.qualifications ?? [],
      experienceRequirements: job.extractedRequirements?.experienceRequirements ?? [],
      responsibilities: job.extractedRequirements?.responsibilities ?? [],
      keywords: job.extractedRequirements?.keywords ?? [],
    },
  };
}

export const JobModel: Model<JobDocument> =
  (mongoose.models.Job as Model<JobDocument> | undefined) ??
  mongoose.model<JobDocument>('Job', jobSchema);
