import type { NextFunction, Request, Response } from 'express';
import type { JobStatus } from '../models/Job';
import * as analysisService from '../services/analysis.service';
import * as jobService from '../services/job.service';
import { AppError } from '../utils/AppError';
import type {
  AnalyzeJobInput,
  CreateJobInput,
  UpdateJobInput,
  UpdateJobStatusInput,
} from '../validators/job.validator';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }
  return req.user.id;
}

function getParamId(req: Request, label = 'job identifier'): string {
  const raw = req.params.id;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
  return raw;
}

export async function createJob(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as CreateJobInput;
    const job = await jobService.createJob(userId, input);

    res.status(201).json({
      success: true,
      data: { job },
    });
  } catch (error) {
    next(error);
  }
}

export async function listJobs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const rawStatus = req.query.status;
    const rawSearch = req.query.search;

    const validStatuses = new Set<JobStatus>([
      'saved',
      'interested',
      'applied',
      'archived',
    ]);
    const status =
      typeof rawStatus === 'string' && validStatuses.has(rawStatus as JobStatus)
        ? (rawStatus as JobStatus)
        : undefined;
    const search = typeof rawSearch === 'string' ? rawSearch : undefined;

    const jobs = await jobService.listUserJobs(userId, { status, search });
    res.status(200).json({
      success: true,
      data: { jobs },
    });
  } catch (error) {
    next(error);
  }
}

export async function getJobById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const job = await jobService.getUserJobById(userId, getParamId(req));

    res.status(200).json({
      success: true,
      data: { job },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateJob(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as UpdateJobInput;
    const job = await jobService.updateUserJob(userId, getParamId(req), input);

    res.status(200).json({
      success: true,
      data: { job },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateJobStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as UpdateJobStatusInput;
    const job = await jobService.updateUserJobStatus(
      userId,
      getParamId(req),
      input.status,
    );

    res.status(200).json({
      success: true,
      data: { job },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteJob(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    await jobService.deleteUserJob(userId, getParamId(req));

    res.status(200).json({
      success: true,
      data: { message: 'Job deleted successfully.' },
    });
  } catch (error) {
    next(error);
  }
}

export async function analyzeJob(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as AnalyzeJobInput;
    const analysis = await analysisService.analyzeResumeAgainstJob(
      userId,
      getParamId(req),
      input.resumeId,
    );

    res.status(201).json({
      success: true,
      data: { analysis },
    });
  } catch (error) {
    next(error);
  }
}

export async function listJobAnalyses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const analyses = await analysisService.listAnalysesForJob(
      userId,
      getParamId(req),
    );

    res.status(200).json({
      success: true,
      data: { analyses },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAnalysisById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const analysis = await analysisService.getAnalysisById(
      userId,
      getParamId(req, 'analysis identifier'),
    );

    res.status(200).json({
      success: true,
      data: { analysis },
    });
  } catch (error) {
    next(error);
  }
}
