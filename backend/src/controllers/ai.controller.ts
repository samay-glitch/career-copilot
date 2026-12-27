import type { NextFunction, Request, Response } from 'express';
import * as aiUsageService from '../services/ai/aiUsage.service';
import * as bulletService from '../services/ai/bulletAssistant.service';
import * as assistantService from '../services/ai/careerAssistant.service';
import * as resumeAIService from '../services/ai/resumeAI.service';
import * as skillGapService from '../services/ai/skillGap.service';
import * as tailoringService from '../services/ai/tailoring.service';
import { AppError } from '../utils/AppError';
import type {
  CreateConversationInput,
  GenerateBulletsInput,
  SelectBulletInput,
  SendMessageInput,
  SkillGapAnalysisInput,
  TailorResumeInput,
} from '../validators/ai.validator';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }
  return req.user.id;
}

function getParam(req: Request, key: string, label: string): string {
  const val = req.params[key];
  if (typeof val !== 'string' || val.length === 0) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
  return val;
}

export async function analyzeResumeAI(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const analysis = await resumeAIService.analyzeResumeWithAI(
      getUserId(req),
      getParam(req, 'resumeId', 'resume identifier'),
    );
    res.status(201).json({ success: true, data: { analysis } });
  } catch (error) {
    next(error);
  }
}

export async function listResumeAIAnalyses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const analyses = await resumeAIService.listResumeAIAnalyses(
      getUserId(req),
      getParam(req, 'resumeId', 'resume identifier'),
    );
    res.status(200).json({ success: true, data: { analyses } });
  } catch (error) {
    next(error);
  }
}

export async function getResumeAIAnalysis(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const analysis = await resumeAIService.getResumeAIAnalysisById(
      getUserId(req),
      getParam(req, 'id', 'analysis identifier'),
    );
    res.status(200).json({ success: true, data: { analysis } });
  } catch (error) {
    next(error);
  }
}

export async function generateBullets(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const generation = await bulletService.generateBulletAlternatives(
      getUserId(req),
      req.body as GenerateBulletsInput,
    );
    res.status(201).json({ success: true, data: { generation } });
  } catch (error) {
    next(error);
  }
}

export async function listBulletHistory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const history = await bulletService.listBulletHistory(getUserId(req));
    res.status(200).json({ success: true, data: { history } });
  } catch (error) {
    next(error);
  }
}

export async function selectBullet(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as SelectBulletInput;
    const generation = await bulletService.selectBulletAlternative(
      getUserId(req),
      getParam(req, 'id', 'bullet generation identifier'),
      body.selectedAlternative,
    );
    res.status(200).json({ success: true, data: { generation } });
  } catch (error) {
    next(error);
  }
}

export async function tailorJobResume(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as TailorResumeInput;
    const tailoring = await tailoringService.generateJobTailoring(
      getUserId(req),
      getParam(req, 'jobId', 'job identifier'),
      body.resumeId,
    );
    res.status(201).json({ success: true, data: { tailoring } });
  } catch (error) {
    next(error);
  }
}

export async function listTailorHistory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const history = await tailoringService.listJobTailoringHistory(
      getUserId(req),
      getParam(req, 'jobId', 'job identifier'),
    );
    res.status(200).json({ success: true, data: { history } });
  } catch (error) {
    next(error);
  }
}

export async function analyzeSkillGap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as SkillGapAnalysisInput;
    const skillGap = await skillGapService.generateSkillGapAnalysis(
      getUserId(req),
      getParam(req, 'jobId', 'job identifier'),
      body.resumeId,
    );
    res.status(200).json({ success: true, data: { skillGap } });
  } catch (error) {
    next(error);
  }
}

export async function createConversation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const conversation = await assistantService.createConversation(
      getUserId(req),
      req.body as CreateConversationInput,
    );
    res.status(201).json({ success: true, data: { conversation } });
  } catch (error) {
    next(error);
  }
}

export async function listConversations(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const conversations = await assistantService.listConversations(getUserId(req));
    res.status(200).json({ success: true, data: { conversations } });
  } catch (error) {
    next(error);
  }
}

export async function getConversation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const conversation = await assistantService.getConversationById(
      getUserId(req),
      getParam(req, 'id', 'conversation identifier'),
    );
    res.status(200).json({ success: true, data: { conversation } });
  } catch (error) {
    next(error);
  }
}

export async function sendMessage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await assistantService.sendConversationMessage(
      getUserId(req),
      getParam(req, 'id', 'conversation identifier'),
      req.body as SendMessageInput,
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function deleteConversation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await assistantService.deleteConversation(
      getUserId(req),
      getParam(req, 'id', 'conversation identifier'),
    );
    res.status(200).json({
      success: true,
      data: { message: 'Conversation deleted successfully.' },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAIUsage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const usage = await aiUsageService.getUserAIUsageSummary(getUserId(req));
    res.status(200).json({ success: true, data: { usage } });
  } catch (error) {
    next(error);
  }
}
