import { Router } from 'express';
import { createAIRouter } from './ai.routes';
import { createAuthRouter } from './auth.routes';
import healthRouter from './health.routes';
import { createAnalysisRouter, createJobRouter } from './job.routes';
import { createResumeRouter } from './resume.routes';
import { createRoadmapRouter } from './roadmap.routes';

export function createApiRouter(): Router {
  const apiRouter = Router();

  apiRouter.use('/health', healthRouter);
  apiRouter.use('/auth', createAuthRouter());
  apiRouter.use('/resumes', createResumeRouter());
  apiRouter.use('/jobs', createJobRouter());
  apiRouter.use('/analyses', createAnalysisRouter());
  apiRouter.use('/ai', createAIRouter());
  apiRouter.use('/roadmaps', createRoadmapRouter());

  return apiRouter;
}
