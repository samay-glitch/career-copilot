import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface TailoringSuggestionItem {
  section: string;
  targetItem: string;
  suggestion: string;
  rationale: string;
}

export interface ResumeTailoringDocument extends Document {
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  jobId: Types.ObjectId;
  resumeFileName: string;
  jobTitle: string;
  company: string;
  summary: string;
  relevantSections: string[];
  skillsToHighlight: string[];
  relevantProjects: string[];
  supportedChanges: TailoringSuggestionItem[];
  missingInformation: string[];
  genuineSkillGaps: string[];
  sectionOrderingAdvice: string[];
  provider: string;
  modelName: string;
  createdAt: Date;
}

export interface SafeResumeTailoring {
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
  supportedChanges: TailoringSuggestionItem[];
  missingInformation: string[];
  genuineSkillGaps: string[];
  sectionOrderingAdvice: string[];
  provider: string;
  model: string;
  createdAt: string;
}

const tailoringSchema = new Schema<ResumeTailoringDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    resumeFileName: { type: String, required: true },
    jobTitle: { type: String, required: true },
    company: { type: String, required: true },
    summary: { type: String, required: true },
    relevantSections: { type: [String], default: [] },
    skillsToHighlight: { type: [String], default: [] },
    relevantProjects: { type: [String], default: [] },
    supportedChanges: {
      type: [
        new Schema<TailoringSuggestionItem>(
          {
            section: { type: String, required: true },
            targetItem: { type: String, required: true },
            suggestion: { type: String, required: true },
            rationale: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    missingInformation: { type: [String], default: [] },
    genuineSkillGaps: { type: [String], default: [] },
    sectionOrderingAdvice: { type: [String], default: [] },
    provider: { type: String, required: true },
    modelName: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

tailoringSchema.index({ userId: 1, jobId: 1, createdAt: -1 });

export function toSafeResumeTailoring(
  doc: ResumeTailoringDocument,
): SafeResumeTailoring {
  return {
    id: doc._id.toString(),
    resumeId: doc.resumeId.toString(),
    jobId: doc.jobId.toString(),
    resumeFileName: doc.resumeFileName,
    jobTitle: doc.jobTitle,
    company: doc.company,
    summary: doc.summary,
    relevantSections: doc.relevantSections,
    skillsToHighlight: doc.skillsToHighlight,
    relevantProjects: doc.relevantProjects,
    supportedChanges: doc.supportedChanges,
    missingInformation: doc.missingInformation,
    genuineSkillGaps: doc.genuineSkillGaps,
    sectionOrderingAdvice: doc.sectionOrderingAdvice,
    provider: doc.provider,
    model: doc.modelName,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const ResumeTailoringModel: Model<ResumeTailoringDocument> =
  (mongoose.models.ResumeTailoring as Model<ResumeTailoringDocument> | undefined) ??
  mongoose.model<ResumeTailoringDocument>('ResumeTailoring', tailoringSchema);
