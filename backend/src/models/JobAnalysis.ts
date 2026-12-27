import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface DimensionScore {
  score: number;
  maxScore: number;
  weight: number;
  explanation: string;
}

export interface ScoreBreakdown {
  requiredSkills: DimensionScore;
  preferredSkills: DimensionScore;
  experienceRelevance: DimensionScore;
  educationAndQualifications: DimensionScore;
  keywordRelevance: DimensionScore;
}

export interface ExperienceAnalysis {
  relevantRoles: string[];
  matchingResponsibilities: string[];
  missingExperienceRequirements: string[];
  summary: string;
}

export interface KeywordAnalysis {
  matchedKeywords: string[];
  missingKeywords: string[];
}

export interface AnalysisRecommendations {
  prioritySkillsToLearn: string[];
  resumeSectionsToImprove: string[];
  experienceClarifications: string[];
  nextSteps: string[];
}

export interface JobAnalysisDocument extends Document {
  userId: Types.ObjectId;
  jobId: Types.ObjectId;
  resumeId: Types.ObjectId;
  resumeFileName: string;
  jobTitle: string;
  company: string;
  overallScore: number;
  scoreBreakdown: ScoreBreakdown;
  matchedSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  matchedQualifications: string[];
  missingQualifications: string[];
  relevantEducation: string[];
  experienceAnalysis: ExperienceAnalysis;
  keywordAnalysis: KeywordAnalysis;
  recommendations: AnalysisRecommendations;
  disclaimer: string;
  analyzedAt: Date;
}

export interface SafeJobAnalysisSummary {
  id: string;
  jobId: string;
  resumeId: string;
  resumeFileName: string;
  jobTitle: string;
  company: string;
  overallScore: number;
  matchedSkillsCount: number;
  missingRequiredSkillsCount: number;
  analyzedAt: string;
}

export interface SafeJobAnalysisDetail extends SafeJobAnalysisSummary {
  scoreBreakdown: ScoreBreakdown;
  matchedSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  matchedQualifications: string[];
  missingQualifications: string[];
  relevantEducation: string[];
  experienceAnalysis: ExperienceAnalysis;
  keywordAnalysis: KeywordAnalysis;
  recommendations: AnalysisRecommendations;
  disclaimer: string;
}

const dimensionScoreSchema = new Schema<DimensionScore>(
  {
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 0 },
    weight: { type: Number, required: true, min: 0 },
    explanation: { type: String, required: true },
  },
  { _id: false },
);

const scoreBreakdownSchema = new Schema<ScoreBreakdown>(
  {
    requiredSkills: { type: dimensionScoreSchema, required: true },
    preferredSkills: { type: dimensionScoreSchema, required: true },
    experienceRelevance: { type: dimensionScoreSchema, required: true },
    educationAndQualifications: { type: dimensionScoreSchema, required: true },
    keywordRelevance: { type: dimensionScoreSchema, required: true },
  },
  { _id: false },
);

const jobAnalysisSchema = new Schema<JobAnalysisDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
      index: true,
    },
    resumeId: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
      index: true,
    },
    resumeFileName: { type: String, required: true },
    jobTitle: { type: String, required: true },
    company: { type: String, required: true },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    scoreBreakdown: { type: scoreBreakdownSchema, required: true },
    matchedSkills: { type: [String], default: [] },
    missingRequiredSkills: { type: [String], default: [] },
    missingPreferredSkills: { type: [String], default: [] },
    matchedQualifications: { type: [String], default: [] },
    missingQualifications: { type: [String], default: [] },
    relevantEducation: { type: [String], default: [] },
    experienceAnalysis: {
      type: new Schema<ExperienceAnalysis>(
        {
          relevantRoles: { type: [String], default: [] },
          matchingResponsibilities: { type: [String], default: [] },
          missingExperienceRequirements: { type: [String], default: [] },
          summary: { type: String, default: '' },
        },
        { _id: false },
      ),
      required: true,
    },
    keywordAnalysis: {
      type: new Schema<KeywordAnalysis>(
        {
          matchedKeywords: { type: [String], default: [] },
          missingKeywords: { type: [String], default: [] },
        },
        { _id: false },
      ),
      required: true,
    },
    recommendations: {
      type: new Schema<AnalysisRecommendations>(
        {
          prioritySkillsToLearn: { type: [String], default: [] },
          resumeSectionsToImprove: { type: [String], default: [] },
          experienceClarifications: { type: [String], default: [] },
          nextSteps: { type: [String], default: [] },
        },
        { _id: false },
      ),
      required: true,
    },
    disclaimer: { type: String, required: true },
    analyzedAt: { type: Date, default: () => new Date() },
  },
  {
    versionKey: false,
  },
);

jobAnalysisSchema.index({ userId: 1, jobId: 1, analyzedAt: -1 });

export function toSafeJobAnalysisSummary(
  analysis: JobAnalysisDocument,
): SafeJobAnalysisSummary {
  return {
    id: analysis._id.toString(),
    jobId: analysis.jobId.toString(),
    resumeId: analysis.resumeId.toString(),
    resumeFileName: analysis.resumeFileName,
    jobTitle: analysis.jobTitle,
    company: analysis.company,
    overallScore: analysis.overallScore,
    matchedSkillsCount: analysis.matchedSkills.length,
    missingRequiredSkillsCount: analysis.missingRequiredSkills.length,
    analyzedAt: analysis.analyzedAt.toISOString(),
  };
}

export function toSafeJobAnalysisDetail(
  analysis: JobAnalysisDocument,
): SafeJobAnalysisDetail {
  return {
    ...toSafeJobAnalysisSummary(analysis),
    scoreBreakdown: analysis.scoreBreakdown,
    matchedSkills: analysis.matchedSkills,
    missingRequiredSkills: analysis.missingRequiredSkills,
    missingPreferredSkills: analysis.missingPreferredSkills,
    matchedQualifications: analysis.matchedQualifications,
    missingQualifications: analysis.missingQualifications,
    relevantEducation: analysis.relevantEducation,
    experienceAnalysis: analysis.experienceAnalysis,
    keywordAnalysis: analysis.keywordAnalysis,
    recommendations: analysis.recommendations,
    disclaimer: analysis.disclaimer,
  };
}

export const JobAnalysisModel: Model<JobAnalysisDocument> =
  (mongoose.models.JobAnalysis as Model<JobAnalysisDocument> | undefined) ??
  mongoose.model<JobAnalysisDocument>('JobAnalysis', jobAnalysisSchema);
