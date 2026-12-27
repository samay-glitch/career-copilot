import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type RoadmapStatus = 'active' | 'completed' | 'archived';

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

export interface LearningRoadmapDocument extends Document {
  userId: Types.ObjectId;
  jobId?: Types.ObjectId;
  resumeId?: Types.ObjectId;
  title: string;
  targetRole: string;
  currentSkillAssessment: string;
  learningObjectives: string[];
  stages: RoadmapStage[];
  progress: number;
  estimatedDuration: string;
  status: RoadmapStatus;
  disclaimer: string;
  provider: string;
  modelName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeLearningRoadmap {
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
  status: RoadmapStatus;
  disclaimer: string;
  provider: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

const roadmapTaskSchema = new Schema<RoadmapTask>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, maxlength: 200 },
    description: { type: String, maxlength: 600 },
    completed: { type: Boolean, default: false },
  },
  { _id: false },
);

const roadmapStageSchema = new Schema<RoadmapStage>(
  {
    order: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, maxlength: 200 },
    topics: { type: [String], default: [] },
    practicalExercises: { type: [String], default: [] },
    projectMilestone: { type: String, maxlength: 400 },
    estimatedDuration: { type: String, required: true, maxlength: 100 },
    completionCriteria: { type: String, required: true, maxlength: 400 },
    recommendedResources: { type: [String], default: [] },
    tasks: { type: [roadmapTaskSchema], default: [] },
  },
  { _id: false },
);

const learningRoadmapSchema = new Schema<LearningRoadmapDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    targetRole: { type: String, required: true, trim: true, maxlength: 160 },
    currentSkillAssessment: { type: String, required: true },
    learningObjectives: { type: [String], default: [] },
    stages: { type: [roadmapStageSchema], default: [] },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    estimatedDuration: { type: String, required: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['active', 'completed', 'archived'],
      default: 'active',
    },
    disclaimer: { type: String, required: true },
    provider: { type: String, required: true },
    modelName: { type: String, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

learningRoadmapSchema.index({ userId: 1, createdAt: -1 });

export function computeRoadmapProgress(stages: RoadmapStage[]): number {
  const allTasks = stages.flatMap((s) => s.tasks ?? []);
  if (allTasks.length === 0) {
    return 0;
  }
  const completedCount = allTasks.filter((t) => t.completed).length;
  return Math.round((completedCount / allTasks.length) * 100);
}

export function toSafeLearningRoadmap(
  doc: LearningRoadmapDocument,
): SafeLearningRoadmap {
  return {
    id: doc._id.toString(),
    ...(doc.jobId ? { jobId: doc.jobId.toString() } : {}),
    ...(doc.resumeId ? { resumeId: doc.resumeId.toString() } : {}),
    title: doc.title,
    targetRole: doc.targetRole,
    currentSkillAssessment: doc.currentSkillAssessment,
    learningObjectives: doc.learningObjectives,
    stages: doc.stages,
    progress: doc.progress,
    estimatedDuration: doc.estimatedDuration,
    status: doc.status,
    disclaimer: doc.disclaimer,
    provider: doc.provider,
    model: doc.modelName,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export const LearningRoadmapModel: Model<LearningRoadmapDocument> =
  (mongoose.models.LearningRoadmap as Model<LearningRoadmapDocument> | undefined) ??
  mongoose.model<LearningRoadmapDocument>('LearningRoadmap', learningRoadmapSchema);
