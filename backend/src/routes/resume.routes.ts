import { Router } from 'express';
import * as resumeController from '../controllers/resume.controller';
import { authenticate } from '../middleware/authenticate';
import { createResumeRateLimiter } from '../middleware/rateLimiter';
import { resumeUploadMiddleware } from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { updateResumeAnalysisSchema } from '../validators/resume.validator';

export function createResumeRouter(): Router {
  const resumeRouter = Router();
  const resumeRateLimiter = createResumeRateLimiter();

  resumeRouter.use(authenticate);

  resumeRouter.post(
    '/',
    resumeRateLimiter,
    resumeUploadMiddleware,
    resumeController.uploadResume,
  );

  resumeRouter.get('/', resumeController.listResumes);
  resumeRouter.get('/:id', resumeController.getResumeById);
  resumeRouter.get('/:id/analysis', resumeController.getResumeAnalysis);

  resumeRouter.patch(
    '/:id/analysis',
    validateBody(updateResumeAnalysisSchema),
    resumeController.updateResumeAnalysis,
  );

  resumeRouter.patch('/:id/primary', resumeController.setPrimaryResume);
  resumeRouter.delete('/:id', resumeController.deleteResume);

  return resumeRouter;
}
