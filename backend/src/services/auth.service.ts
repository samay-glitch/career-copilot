import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Types } from 'mongoose';
import { env } from '../config/env';
import { RefreshTokenModel, type RefreshTokenDocument } from '../models/RefreshToken';
import { toSafeUser, UserModel, type SafeUser } from '../models/User';
import { AppError } from '../utils/AppError';
import {
  generateOpaqueRefreshToken,
  hashRefreshToken,
  signAccessToken,
} from '../utils/tokens';
import type {
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '../validators/auth.validator';

export interface SessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthResult {
  user: SafeUser;
  accessToken: string;
  rawRefreshToken: string;
}

async function createRefreshSession(
  userId: Types.ObjectId,
  familyId: string,
  metadata: SessionMetadata,
): Promise<{ rawRefreshToken: string; tokenRecord: RefreshTokenDocument }> {
  const rawRefreshToken = generateOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  const tokenRecord = await RefreshTokenModel.create({
    userId,
    familyId,
    tokenHash,
    expiresAt,
    ...(metadata.userAgent ? { userAgent: metadata.userAgent.slice(0, 512) } : {}),
    ...(metadata.ipAddress ? { ipAddress: metadata.ipAddress.slice(0, 64) } : {}),
  });

  return { rawRefreshToken, tokenRecord };
}

export async function registerUser(
  input: RegisterInput,
  metadata: SessionMetadata,
): Promise<AuthResult> {
  const existingUser = await UserModel.findOne({ email: input.email }).select('_id');
  if (existingUser) {
    throw new AppError(
      'An account with this email already exists.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  const accessToken = signAccessToken(user._id.toString());
  const { rawRefreshToken } = await createRefreshSession(
    user._id,
    crypto.randomUUID(),
    metadata,
  );

  return {
    user: toSafeUser(user),
    accessToken,
    rawRefreshToken,
  };
}

export async function loginUser(
  input: LoginInput,
  metadata: SessionMetadata,
): Promise<AuthResult> {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');

  if (!user || !user.isActive) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken(user._id.toString());
  const { rawRefreshToken } = await createRefreshSession(
    user._id,
    crypto.randomUUID(),
    metadata,
  );

  return {
    user: toSafeUser(user),
    accessToken,
    rawRefreshToken,
  };
}

export async function refreshSession(
  rawRefreshToken: string | undefined,
  metadata: SessionMetadata,
): Promise<AuthResult> {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is missing.', 401, 'REFRESH_TOKEN_MISSING');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const existingToken = await RefreshTokenModel.findOne({ tokenHash });

  if (!existingToken) {
    throw new AppError('Invalid refresh token.', 401, 'INVALID_REFRESH_TOKEN');
  }

  if (existingToken.revokedAt !== null) {
    await RefreshTokenModel.updateMany(
      { familyId: existingToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw new AppError(
      'Refresh token reuse detected. Please sign in again.',
      401,
      'REFRESH_TOKEN_REUSED',
    );
  }

  if (existingToken.expiresAt.getTime() <= Date.now()) {
    existingToken.revokedAt = new Date();
    await existingToken.save();
    throw new AppError('Refresh token has expired.', 401, 'REFRESH_TOKEN_EXPIRED');
  }

  const user = await UserModel.findById(existingToken.userId);
  if (!user || !user.isActive) {
    existingToken.revokedAt = new Date();
    await existingToken.save();
    throw new AppError('User account is unavailable.', 401, 'UNAUTHORIZED');
  }

  const { rawRefreshToken: nextRawRefreshToken, tokenRecord: nextTokenRecord } =
    await createRefreshSession(user._id, existingToken.familyId, metadata);

  const revokedPrevious = await RefreshTokenModel.findOneAndUpdate(
    { _id: existingToken._id, revokedAt: null },
    {
      $set: {
        revokedAt: new Date(),
        replacedByTokenId: nextTokenRecord._id,
      },
    },
    { returnDocument: 'after' },
  );

  if (!revokedPrevious) {
    await RefreshTokenModel.updateMany(
      { familyId: existingToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw new AppError(
      'Refresh token reuse detected. Please sign in again.',
      401,
      'REFRESH_TOKEN_REUSED',
    );
  }

  const accessToken = signAccessToken(user._id.toString());

  return {
    user: toSafeUser(user),
    accessToken,
    rawRefreshToken: nextRawRefreshToken,
  };
}

export async function logoutSession(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  await RefreshTokenModel.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function logoutAllSessions(userId: string): Promise<number> {
  const result = await RefreshTokenModel.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  return result.modifiedCount;
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  return toSafeUser(user);
}

export async function updateCurrentUserProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<SafeUser> {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  if (input.name !== undefined) {
    user.name = input.name;
  }

  if (!user.profile) {
    user.profile = {};
  }

  if (input.headline !== undefined) {
    user.profile.headline = input.headline || undefined;
  }
  if (input.university !== undefined) {
    user.profile.university = input.university || undefined;
  }
  if (input.degree !== undefined) {
    user.profile.degree = input.degree || undefined;
  }
  if (input.graduationYear !== undefined) {
    user.profile.graduationYear =
      input.graduationYear === null ? undefined : input.graduationYear;
  }

  await user.save();
  return toSafeUser(user);
}
