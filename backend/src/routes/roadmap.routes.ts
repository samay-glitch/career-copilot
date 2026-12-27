import { Router } from 'express';
import * as roadmapController from '../controllers/roadmap.controller';
import { authenticate } from '../middleware/authenticate';
import { createAIRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  createRoadmapSchema,
  updateRoadmapProgressSchema,
  updateRoadmapSchema,
} from '../validators/ai.validator';

export function createRoadmapRouter(): Router {
  const roadmapRouter = Router();
  const aiRateLimiter = createAIRateLimiter();

  roadmapRouter.use(authenticate);

  roadmapRouter.post(
    '/',
    aiRateLimiter,
    validateBody(createRoadmapSchema),
    roadmapController.createRoadmap,
  );
  roadmapRouter.get('/', roadmapController.listRoadmaps);
  roadmapRouter.get('/:id', roadmapController.getRoadmap);
  roadmapRouter.patch(
    '/:id',
    validateBody(updateRoadmapSchema),
    roadmapController.updateRoadmap,
  );
  roadmapRouter.patch(
    '/:id/progress',
    validateBody(updateRoadmapProgressSchema),
    roadmapController.updateRoadmapProgress,
  );
  roadmapRouter.delete('/:id', roadmapController.deleteRoadmap);

  return roadmapRouter;
}
