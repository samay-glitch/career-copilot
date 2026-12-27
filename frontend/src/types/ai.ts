export type AIFeatureKey =
  | 'resume_review'
  | 'bullet_generation'
  | 'resume_tailoring'
  | 'skill_gap'
  | 'roadmap_generation'
  | 'career_assistant';

export type BulletStyle =
  | 'concise-technical'
  | 'achievement-focused'
  | 'professional'
  | 'software-engineering'
  | 'internship-focused';

export interface ResumeAIAnalysis {
  id: string;
  resumeId: string;
  overallScore: number;
  summary: string;
  sectionScores: Array<{
    section: string;
    score: number;
    feedback: string;
  }>;
  strengths: string[];
  weaknesses: string[];
  suggestions: Array<{
    section: string;
    issue: string;
    suggestion: string;
    requiresUserConfirmation: boolean;
  }>;
  priorityImprovements: string[];
  extractedFactsSummary: string[];
  provider: string;
  model: string;
  createdAt: string;
}

export interface BulletAlternative {
  bullet: string;
  explanation: string;
  missingInfoPlaceholders: string[];
}

export interface ResumeBulletGeneration {
  id: string;
  resumeId?: string;
  originalText: string;
  additionalContext?: string;
  style: BulletStyle;
  generatedAlternatives: BulletAlternative[];
  selectedAlternative?: string;
  provider: string;
  model: string;
  createdAt: string;
}

export interface ResumeTailoring {
  id: string;
  resumeId: string;
  jobId: string;
  resumeFileName: string;
  jobTitle: string;
  company: string;
  summary: string;
  relevantSections: string[];
  skillsToHighlight: string[];
  relevantProjects: string[];
  supportedChanges: Array<{
    section: string;
    targetItem: string;
    suggestion: string;
    rationale: string;
  }>;
  missingInformation: string[];
  genuineSkillGaps: string[];
  sectionOrderingAdvice: string[];
  provider: string;
  model: string;
  createdAt: string;
}

export interface SkillGapAnalysisResult {
  jobId: string;
  resumeId: string;
  deterministicBaseline: {
    overallScore: number;
    matchedSkills: string[];
    missingRequiredSkills: string[];
    missingPreferredSkills: string[];
  };
  aiAnalysis: {
    currentStrengths: string[];
    missingTechnicalSkills: string[];
    prioritySkills: Array<{
      skill: string;
      priority: 'high' | 'medium' | 'low';
      difficulty: 'beginner' | 'intermediate' | 'advanced';
      reason: string;
    }>;
    optionalSkills: string[];
    practicalExercises: string[];
    projectIdeas: Array<{
      title: string;
      description: string;
      skillsPracticed: string[];
    }>;
    learningSequence: string[];
  };
  disclaimer: string;
  provider: string;
  model: string;
}

export interface RoadmapTask {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
}

export interface RoadmapStage {
  order: number;
  title: string;
  topics: string[];
  practicalExercises: string[];
  projectMilestone?: string;
  estimatedDuration: string;
  completionCriteria: string;
  recommendedResources: string[];
  tasks: RoadmapTask[];
}

export interface LearningRoadmap {
  id: string;
  jobId?: string;
  resumeId?: string;
  title: string;
  targetRole: string;
  currentSkillAssessment: string;
  learningObjectives: string[];
  stages: RoadmapStage[];
  progress: number;
  estimatedDuration: string;
  status: 'active' | 'completed' | 'archived';
  disclaimer: string;
  provider: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerConversationSummary {
  id: string;
  title: string;
  contextReferences: {
    resumeId?: string;
    jobId?: string;
    roadmapId?: string;
  };
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CareerConversationDetail extends CareerConversationSummary {
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    createdAt: string;
  }>;
}

export interface AIUsageSummary {
  provider: string;
  model: string;
  providerAvailable: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  totalRequestsAllTime: number;
  byFeatureToday: Record<AIFeatureKey, number>;
  recentUsage: Array<{
    id: string;
    feature: AIFeatureKey;
    provider: string;
    model: string;
    createdAt: string;
  }>;
}
