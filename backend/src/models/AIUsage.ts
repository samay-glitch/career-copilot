import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';
import type { AIFeatureKey } from '../config/ai';

export interface AIUsageDocument extends Document {
  userId: Types.ObjectId;
  feature: AIFeatureKey;
  provider: string;
  modelName: string;
  requestCount: number;
  tokenUsage?: {
    promptTokens?: number;
    candidateTokens?: number;
    totalTokens?: number;
  };
  createdAt: Date;
}

const aiUsageSchema = new Schema<AIUsageDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    feature: {
      type: String,
      enum: [
        'resume_review',
        'bullet_generation',
        'resume_tailoring',
        'skill_gap',
        'roadmap_generation',
        'career_assistant',
      ],
      required: true,
    },
    provider: { type: String, required: true, trim: true },
    modelName: { type: String, required: true, trim: true },
    requestCount: { type: Number, default: 1, min: 1 },
    tokenUsage: {
      type: new Schema(
        {
          promptTokens: { type: Number, min: 0 },
          candidateTokens: { type: Number, min: 0 },
          totalTokens: { type: Number, min: 0 },
        },
        { _id: false },
      ),
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

aiUsageSchema.index({ userId: 1, createdAt: -1 });

export const AIUsageModel: Model<AIUsageDocument> =
  (mongoose.models.AIUsage as Model<AIUsageDocument> | undefined) ??
  mongoose.model<AIUsageDocument>('AIUsage', aiUsageSchema);
