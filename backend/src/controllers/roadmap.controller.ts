import type { NextFunction, Request, Response } from 'express';
import * as roadmapService from '../services/ai/roadmap.service';
import { AppError } from '../utils/AppError';
import type {
  CreateRoadmapInput,
  UpdateRoadmapInput,
  UpdateRoadmapProgressInput,
} from '../validators/ai.validator';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }
  return req.user.id;
}

function getId(req: Request): string {
  const raw = req.params.id;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new AppError('Invalid roadmap identifier.', 400, 'INVALID_ID');
  }
  return raw;
}

export async function createRoadmap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roadmap = await roadmapService.createLearningRoadmap(
      getUserId(req),
      req.body as CreateRoadmapInput,
    );
    res.status(201).json({ success: true, data: { roadmap } });
  } catch (error) {
    next(error);
  }
}

export async function listRoadmaps(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roadmaps = await roadmapService.listUserRoadmaps(getUserId(req));
    res.status(200).json({ success: true, data: { roadmaps } });
  } catch (error) {
    next(error);
  }
}

export async function getRoadmap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roadmap = await roadmapService.getRoadmapById(
      getUserId(req),
      getId(req),
    );
    res.status(200).json({ success: true, data: { roadmap } });
  } catch (error) {
    next(error);
  }
}

export async function updateRoadmap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roadmap = await roadmapService.updateRoadmap(
      getUserId(req),
      getId(req),
      req.body as UpdateRoadmapInput,
    );
    res.status(200).json({ success: true, data: { roadmap } });
  } catch (error) {
    next(error);
  }
}

export async function updateRoadmapProgress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roadmap = await roadmapService.updateRoadmapTaskProgress(
      getUserId(req),
      getId(req),
      req.body as UpdateRoadmapProgressInput,
    );
    res.status(200).json({ success: true, data: { roadmap } });
  } catch (error) {
    next(error);
  }
}

export async function deleteRoadmap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await roadmapService.deleteRoadmap(getUserId(req), getId(req));
    res.status(200).json({
      success: true,
      data: { message: 'Learning roadmap deleted successfully.' },
    });
  } catch (error) {
    next(error);
  }
}
