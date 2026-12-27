import { Router } from 'express';
import * as jobController from '../controllers/job.controller';
import { authenticate } from '../middleware/authenticate';
import { validateBody } from '../middleware/validate';
import {
  analyzeJobSchema,
  createJobSchema,
  updateJobSchema,
  updateJobStatusSchema,
} from '../validators/job.validator';

export function createJobRouter(): Router {
  const jobRouter = Router();

  jobRouter.use(authenticate);

  jobRouter.post('/', validateBody(createJobSchema), jobController.createJob);
  jobRouter.get('/', jobController.listJobs);
  jobRouter.get('/:id', jobController.getJobById);
  jobRouter.patch('/:id', validateBody(updateJobSchema), jobController.updateJob);
  jobRouter.patch(
    '/:id/status',
    validateBody(updateJobStatusSchema),
    jobController.updateJobStatus,
  );
  jobRouter.delete('/:id', jobController.deleteJob);

  jobRouter.post(
    '/:id/analyze',
    validateBody(analyzeJobSchema),
    jobController.analyzeJob,
  );
  jobRouter.get('/:id/analyses', jobController.listJobAnalyses);

  return jobRouter;
}

export function createAnalysisRouter(): Router {
  const analysisRouter = Router();
  analysisRouter.use(authenticate);
  analysisRouter.get('/:id', jobController.getAnalysisById);
  return analysisRouter;
}
