import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface ResumeAISectionScore {
  section: string;
  score: number;
  feedback: string;
}

export interface ResumeAISuggestion {
  section: string;
  issue: string;
  suggestion: string;
  requiresUserConfirmation: boolean;
}

export interface ResumeAIAnalysisDocument extends Document {
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  overallScore: number;
  summary: string;
  sectionScores: ResumeAISectionScore[];
  strengths: string[];
  weaknesses: string[];
  suggestions: ResumeAISuggestion[];
  priorityImprovements: string[];
  extractedFactsSummary: string[];
  provider: string;
  modelName: string;
  createdAt: Date;
}

export interface SafeResumeAIAnalysis {
  id: string;
  resumeId: string;
  overallScore: number;
  summary: string;
  sectionScores: ResumeAISectionScore[];
  strengths: string[];
  weaknesses: string[];
  suggestions: ResumeAISuggestion[];
  priorityImprovements: string[];
  extractedFactsSummary: string[];
  provider: string;
  model: string;
  createdAt: string;
}

const resumeAIAnalysisSchema = new Schema<ResumeAIAnalysisDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    summary: { type: String, required: true },
    sectionScores: {
      type: [
        new Schema<ResumeAISectionScore>(
          {
            section: { type: String, required: true },
            score: { type: Number, required: true, min: 0, max: 100 },
            feedback: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    suggestions: {
      type: [
        new Schema<ResumeAISuggestion>(
          {
            section: { type: String, required: true },
            issue: { type: String, required: true },
            suggestion: { type: String, required: true },
            requiresUserConfirmation: { type: Boolean, default: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    priorityImprovements: { type: [String], default: [] },
    extractedFactsSummary: { type: [String], default: [] },
    provider: { type: String, required: true },
    modelName: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

resumeAIAnalysisSchema.index({ userId: 1, resumeId: 1, createdAt: -1 });

export function toSafeResumeAIAnalysis(
  doc: ResumeAIAnalysisDocument,
): SafeResumeAIAnalysis {
  return {
    id: doc._id.toString(),
    resumeId: doc.resumeId.toString(),
    overallScore: doc.overallScore,
    summary: doc.summary,
    sectionScores: doc.sectionScores,
    strengths: doc.strengths,
    weaknesses: doc.weaknesses,
    suggestions: doc.suggestions,
    priorityImprovements: doc.priorityImprovements,
    extractedFactsSummary: doc.extractedFactsSummary,
    provider: doc.provider,
    model: doc.modelName,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const ResumeAIAnalysisModel: Model<ResumeAIAnalysisDocument> =
  (mongoose.models.ResumeAIAnalysis as Model<ResumeAIAnalysisDocument> | undefined) ??
  mongoose.model<ResumeAIAnalysisDocument>('ResumeAIAnalysis', resumeAIAnalysisSchema);
