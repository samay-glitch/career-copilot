import mongoose from 'mongoose';
import {
  JobModel,
  toSafeJobDetail,
  toSafeJobSummary,
  type JobDocument,
  type JobStatus,
  type SafeJobDetail,
  type SafeJobSummary,
} from '../models/Job';
import { JobAnalysisModel } from '../models/JobAnalysis';
import { AppError } from '../utils/AppError';
import type { CreateJobInput, UpdateJobInput } from '../validators/job.validator';
import { parseJobDescription } from './jobParser.service';

export function assertValidObjectId(id: string, label = 'identifier'): void {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
}

export async function findOwnedJobOrThrow(
  userId: string,
  jobId: string,
): Promise<JobDocument> {
  assertValidObjectId(jobId, 'job identifier');
  const job = await JobModel.findOne({ _id: jobId, userId });
  if (!job) {
    throw new AppError('Job not found.', 404, 'JOB_NOT_FOUND');
  }
  return job;
}

export async function createJob(
  userId: string,
  input: CreateJobInput,
): Promise<SafeJobDetail> {
  const extractedRequirements = parseJobDescription(input.description);

  const job = await JobModel.create({
    userId,
    title: input.title,
    company: input.company,
    ...(input.location ? { location: input.location } : {}),
    jobType: input.jobType,
    ...(input.applicationUrl ? { applicationUrl: input.applicationUrl } : {}),
    description: input.description,
    extractedRequirements,
    status: input.status,
  });

  return toSafeJobDetail(job);
}

export interface ListJobsFilters {
  status?: JobStatus;
  search?: string;
}

export async function listUserJobs(
  userId: string,
  filters: ListJobsFilters = {},
): Promise<SafeJobSummary[]> {
  const query: Record<string, unknown> = { userId };

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.search && filters.search.trim().length > 0) {
    const escaped = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [{ title: regex }, { company: regex }, { location: regex }];
  }

  const jobs = await JobModel.find(query).sort({ createdAt: -1 });
  return jobs.map(toSafeJobSummary);
}

export async function getUserJobById(
  userId: string,
  jobId: string,
): Promise<SafeJobDetail> {
  const job = await findOwnedJobOrThrow(userId, jobId);
  return toSafeJobDetail(job);
}

export async function updateUserJob(
  userId: string,
  jobId: string,
  input: UpdateJobInput,
): Promise<SafeJobDetail> {
  const job = await findOwnedJobOrThrow(userId, jobId);

  if (input.title !== undefined) job.title = input.title;
  if (input.company !== undefined) job.company = input.company;
  if (input.location !== undefined) {
    job.location = input.location || undefined;
  }
  if (input.jobType !== undefined) job.jobType = input.jobType;
  if (input.applicationUrl !== undefined) {
    job.applicationUrl = input.applicationUrl || undefined;
  }
  if (input.status !== undefined) job.status = input.status;

  if (input.description !== undefined) {
    job.description = input.description;
    job.extractedRequirements = parseJobDescription(input.description);
  }

  await job.save();
  return toSafeJobDetail(job);
}

export async function updateUserJobStatus(
  userId: string,
  jobId: string,
  status: JobStatus,
): Promise<SafeJobSummary> {
  const job = await findOwnedJobOrThrow(userId, jobId);
  job.status = status;
  await job.save();
  return toSafeJobSummary(job);
}

export async function deleteUserJob(userId: string, jobId: string): Promise<void> {
  const job = await findOwnedJobOrThrow(userId, jobId);
  await JobAnalysisModel.deleteMany({ jobId: job._id, userId });
  await JobModel.deleteOne({ _id: job._id, userId });
}
