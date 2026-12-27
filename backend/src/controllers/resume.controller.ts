import type { NextFunction, Request, Response } from 'express';
import * as resumeService from '../services/resume.service';
import { AppError } from '../utils/AppError';
import type { UpdateResumeAnalysisInput } from '../validators/resume.validator';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }
  return req.user.id;
}

function getResumeIdParam(req: Request): string {
  const raw = req.params.id;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new AppError('Invalid resume identifier.', 400, 'INVALID_RESUME_ID');
  }
  return raw;
}

export async function uploadResume(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const resume = await resumeService.uploadAndParseResume(userId, req.file);

    res.status(201).json({
      success: true,
      data: {
        resume,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listResumes(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const resumes = await resumeService.listUserResumes(userId);

    res.status(200).json({
      success: true,
      data: {
        resumes,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getResumeById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const resume = await resumeService.getUserResumeById(
      userId,
      getResumeIdParam(req),
    );

    res.status(200).json({
      success: true,
      data: {
        resume,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getResumeAnalysis(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const analysis = await resumeService.getUserResumeAnalysis(
      userId,
      getResumeIdParam(req),
    );

    res.status(200).json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateResumeAnalysis(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as UpdateResumeAnalysisInput;
    const resume = await resumeService.updateUserResumeAnalysis(
      userId,
      getResumeIdParam(req),
      input,
    );

    res.status(200).json({
      success: true,
      data: {
        resume,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function setPrimaryResume(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const resume = await resumeService.setPrimaryResume(
      userId,
      getResumeIdParam(req),
    );

    res.status(200).json({
      success: true,
      data: {
        resume,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteResume(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    await resumeService.deleteUserResume(userId, getResumeIdParam(req));

    res.status(200).json({
      success: true,
      data: {
        message: 'Resume deleted successfully.',
      },
    });
  } catch (error) {
    next(error);
  }
}
