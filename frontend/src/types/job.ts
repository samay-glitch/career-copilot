export type JobType = 'internship' | 'full-time' | 'part-time' | 'contract' | 'other';
export type JobStatus = 'saved' | 'interested' | 'applied' | 'archived';

export interface JobExtractedRequirements {
  requiredSkills: string[];
  preferredSkills: string[];
  languages: string[];
  frameworksAndLibraries: string[];
  databases: string[];
  toolsAndPlatforms: string[];
  qualifications: string[];
  experienceRequirements: string[];
  responsibilities: string[];
  keywords: string[];
}

export interface JobSummary {
  id: string;
  title: string;
  company: string;
  location?: string;
  jobType: JobType;
  applicationUrl?: string;
  status: JobStatus;
  requiredSkillsCount: number;
  preferredSkillsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface JobDetail extends JobSummary {
  description: string;
  extractedRequirements: JobExtractedRequirements;
}

export interface CreateJobPayload {
  title: string;
  company: string;
  location?: string;
  jobType: JobType;
  applicationUrl?: string;
  description: string;
  status?: JobStatus;
}

export interface UpdateJobPayload {
  title?: string;
  company?: string;
  location?: string;
  jobType?: JobType;
  applicationUrl?: string;
  description?: string;
  status?: JobStatus;
}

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

export interface JobAnalysisSummary {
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

export interface JobAnalysisDetail extends JobAnalysisSummary {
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
