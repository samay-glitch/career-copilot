import {
  JobAnalysisModel,
  toSafeJobAnalysisDetail,
  toSafeJobAnalysisSummary,
  type SafeJobAnalysisDetail,
  type SafeJobAnalysisSummary,
} from '../models/JobAnalysis';
import { ResumeModel } from '../models/Resume';
import { AppError } from '../utils/AppError';
import { assertValidObjectId, findOwnedJobOrThrow } from './job.service';
import { matchResumeToJob } from './matching.service';

export async function analyzeResumeAgainstJob(
  userId: string,
  jobId: string,
  resumeId: string,
): Promise<SafeJobAnalysisDetail> {
  const job = await findOwnedJobOrThrow(userId, jobId);

  assertValidObjectId(resumeId, 'resume identifier');
  const resume = await ResumeModel.findOne({ _id: resumeId, userId });
  if (!resume) {
    throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
  }

  const matchResult = matchResumeToJob(
    resume.parsedData,
    resume.extractedText ?? '',
    job.extractedRequirements,
  );

  const analysis = await JobAnalysisModel.create({
    userId,
    jobId: job._id,
    resumeId: resume._id,
    resumeFileName: resume.originalFileName,
    jobTitle: job.title,
    company: job.company,
    ...matchResult,
    analyzedAt: new Date(),
  });

  return toSafeJobAnalysisDetail(analysis);
}

export async function listAnalysesForJob(
  userId: string,
  jobId: string,
): Promise<SafeJobAnalysisSummary[]> {
  const job = await findOwnedJobOrThrow(userId, jobId);

  const analyses = await JobAnalysisModel.find({
    userId,
    jobId: job._id,
  }).sort({ analyzedAt: -1 });

  return analyses.map(toSafeJobAnalysisSummary);
}

export async function getAnalysisById(
  userId: string,
  analysisId: string,
): Promise<SafeJobAnalysisDetail> {
  assertValidObjectId(analysisId, 'analysis identifier');

  const analysis = await JobAnalysisModel.findOne({ _id: analysisId, userId });
  if (!analysis) {
    throw new AppError('Analysis not found.', 404, 'ANALYSIS_NOT_FOUND');
  }

  return toSafeJobAnalysisDetail(analysis);
}
