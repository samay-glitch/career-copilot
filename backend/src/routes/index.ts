import { Router } from 'express';
import { createAuthRouter } from './auth.routes';
import healthRouter from './health.routes';
import { createAnalysisRouter, createJobRouter } from './job.routes';
import { createResumeRouter } from './resume.routes';

export function createApiRouter(): Router {
  const apiRouter = Router();

  apiRouter.use('/health', healthRouter);
  apiRouter.use('/auth', createAuthRouter());
  apiRouter.use('/resumes', createResumeRouter());
  apiRouter.use('/jobs', createJobRouter());
  apiRouter.use('/analyses', createAnalysisRouter());

  return apiRouter;
}
