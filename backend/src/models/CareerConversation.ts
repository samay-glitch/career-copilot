import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  createdAt: Date;
}

export interface ConversationContextReferences {
  resumeId?: Types.ObjectId;
  jobId?: Types.ObjectId;
  roadmapId?: Types.ObjectId;
}

export interface CareerConversationDocument extends Document {
  userId: Types.ObjectId;
  title: string;
  contextReferences: ConversationContextReferences;
  messages: ConversationMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeCareerConversationSummary {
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

export interface SafeCareerConversationDetail extends SafeCareerConversationSummary {
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    createdAt: string;
  }>;
}

const messageSchema = new Schema<ConversationMessage>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 12000 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const careerConversationSchema = new Schema<CareerConversationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    contextReferences: {
      type: new Schema<ConversationContextReferences>(
        {
          resumeId: { type: Schema.Types.ObjectId, ref: 'Resume' },
          jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
          roadmapId: { type: Schema.Types.ObjectId, ref: 'LearningRoadmap' },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
    messages: { type: [messageSchema], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

careerConversationSchema.index({ userId: 1, updatedAt: -1 });

export function toSafeConversationSummary(
  doc: CareerConversationDocument,
): SafeCareerConversationSummary {
  return {
    id: doc._id.toString(),
    title: doc.title,
    contextReferences: {
      ...(doc.contextReferences?.resumeId
        ? { resumeId: doc.contextReferences.resumeId.toString() }
        : {}),
      ...(doc.contextReferences?.jobId
        ? { jobId: doc.contextReferences.jobId.toString() }
        : {}),
      ...(doc.contextReferences?.roadmapId
        ? { roadmapId: doc.contextReferences.roadmapId.toString() }
        : {}),
    },
    messageCount: doc.messages.length,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toSafeConversationDetail(
  doc: CareerConversationDocument,
): SafeCareerConversationDetail {
  return {
    ...toSafeConversationSummary(doc),
    messages: doc.messages.map((m) => ({
      role: m.role,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export const CareerConversationModel: Model<CareerConversationDocument> =
  (mongoose.models.CareerConversation as
    | Model<CareerConversationDocument>
    | undefined) ??
  mongoose.model<CareerConversationDocument>(
    'CareerConversation',
    careerConversationSchema,
  );
