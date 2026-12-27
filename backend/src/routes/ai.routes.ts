import { Router } from 'express';
import * as aiController from '../controllers/ai.controller';
import { authenticate } from '../middleware/authenticate';
import { createAIRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  createConversationSchema,
  generateBulletsSchema,
  selectBulletSchema,
  sendMessageSchema,
  skillGapAnalysisSchema,
  tailorResumeSchema,
} from '../validators/ai.validator';

export function createAIRouter(): Router {
  const aiRouter = Router();
  const aiRateLimiter = createAIRateLimiter();

  aiRouter.use(authenticate);

  // Resume AI Review
  aiRouter.post(
    '/resumes/:resumeId/analyze',
    aiRateLimiter,
    aiController.analyzeResumeAI,
  );
  aiRouter.get('/resumes/:resumeId/analyses', aiController.listResumeAIAnalyses);
  aiRouter.get('/resume-analyses/:id', aiController.getResumeAIAnalysis);

  // Bullet Assistant
  aiRouter.post(
    '/bullets/generate',
    aiRateLimiter,
    validateBody(generateBulletsSchema),
    aiController.generateBullets,
  );
  aiRouter.get('/bullets/history', aiController.listBulletHistory);
  aiRouter.patch(
    '/bullets/:id/select',
    validateBody(selectBulletSchema),
    aiController.selectBullet,
  );

  // Job-Specific Resume Tailoring & Skill Gap
  aiRouter.post(
    '/jobs/:jobId/tailor',
    aiRateLimiter,
    validateBody(tailorResumeSchema),
    aiController.tailorJobResume,
  );
  aiRouter.get('/jobs/:jobId/tailor-history', aiController.listTailorHistory);
  aiRouter.post(
    '/jobs/:jobId/skill-gap',
    aiRateLimiter,
    validateBody(skillGapAnalysisSchema),
    aiController.analyzeSkillGap,
  );

  // Conversational Career Assistant
  aiRouter.post(
    '/conversations',
    validateBody(createConversationSchema),
    aiController.createConversation,
  );
  aiRouter.get('/conversations', aiController.listConversations);
  aiRouter.get('/conversations/:id', aiController.getConversation);
  aiRouter.post(
    '/conversations/:id/messages',
    aiRateLimiter,
    validateBody(sendMessageSchema),
    aiController.sendMessage,
  );
  aiRouter.delete('/conversations/:id', aiController.deleteConversation);

  // Usage
  aiRouter.get('/usage', aiController.getAIUsage);

  return aiRouter;
}
