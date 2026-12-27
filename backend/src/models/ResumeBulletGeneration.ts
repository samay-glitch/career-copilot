import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export type BulletStyle =
  | 'concise-technical'
  | 'achievement-focused'
  | 'professional'
  | 'software-engineering'
  | 'internship-focused';

export interface BulletAlternative {
  bullet: string;
  explanation: string;
  missingInfoPlaceholders: string[];
}

export interface ResumeBulletGenerationDocument extends Document {
  userId: Types.ObjectId;
  resumeId?: Types.ObjectId;
  originalText: string;
  additionalContext?: string;
  style: BulletStyle;
  generatedAlternatives: BulletAlternative[];
  selectedAlternative?: string;
  provider: string;
  modelName: string;
  createdAt: Date;
}

export interface SafeResumeBulletGeneration {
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

const bulletSchema = new Schema<ResumeBulletGenerationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume' },
    originalText: { type: String, required: true, maxlength: 2000 },
    additionalContext: { type: String, maxlength: 1500 },
    style: {
      type: String,
      enum: [
        'concise-technical',
        'achievement-focused',
        'professional',
        'software-engineering',
        'internship-focused',
      ],
      required: true,
    },
    generatedAlternatives: {
      type: [
        new Schema<BulletAlternative>(
          {
            bullet: { type: String, required: true },
            explanation: { type: String, required: true },
            missingInfoPlaceholders: { type: [String], default: [] },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    selectedAlternative: { type: String, maxlength: 2000 },
    provider: { type: String, required: true },
    modelName: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

bulletSchema.index({ userId: 1, createdAt: -1 });

export function toSafeResumeBulletGeneration(
  doc: ResumeBulletGenerationDocument,
): SafeResumeBulletGeneration {
  return {
    id: doc._id.toString(),
    ...(doc.resumeId ? { resumeId: doc.resumeId.toString() } : {}),
    originalText: doc.originalText,
    ...(doc.additionalContext ? { additionalContext: doc.additionalContext } : {}),
    style: doc.style,
    generatedAlternatives: doc.generatedAlternatives,
    ...(doc.selectedAlternative ? { selectedAlternative: doc.selectedAlternative } : {}),
    provider: doc.provider,
    model: doc.modelName,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const ResumeBulletGenerationModel: Model<ResumeBulletGenerationDocument> =
  (mongoose.models.ResumeBulletGeneration as
    | Model<ResumeBulletGenerationDocument>
    | undefined) ??
  mongoose.model<ResumeBulletGenerationDocument>(
    'ResumeBulletGeneration',
    bulletSchema,
  );
