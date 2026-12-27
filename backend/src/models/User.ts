import mongoose, { type Document, type Model, Schema } from 'mongoose';

export interface UserProfile {
  headline?: string;
  university?: string;
  degree?: string;
  graduationYear?: number;
  profilePicture?: string;
}

export interface UserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  profile: UserProfile;
  isEmailVerified: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  profile: UserProfile;
  isEmailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const userProfileSchema = new Schema<UserProfile>(
  {
    headline: { type: String, trim: true, maxlength: 160 },
    university: { type: String, trim: true, maxlength: 160 },
    degree: { type: String, trim: true, maxlength: 120 },
    graduationYear: { type: Number, min: 1950, max: 2050 },
    profilePicture: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const userSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    profile: {
      type: userProfileSchema,
      default: () => ({}),
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export function toSafeUser(user: UserDocument): SafeUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profile: {
      ...(user.profile?.headline !== undefined ? { headline: user.profile.headline } : {}),
      ...(user.profile?.university !== undefined ? { university: user.profile.university } : {}),
      ...(user.profile?.degree !== undefined ? { degree: user.profile.degree } : {}),
      ...(user.profile?.graduationYear !== undefined
        ? { graduationYear: user.profile.graduationYear }
        : {}),
      ...(user.profile?.profilePicture !== undefined
        ? { profilePicture: user.profile.profilePicture }
        : {}),
    },
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export const UserModel: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>('User', userSchema);
