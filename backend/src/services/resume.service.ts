import mongoose from 'mongoose';
import { detectAndValidateResumeFile } from '../middleware/upload';
import {
  ResumeModel,
  toSafeResumeDetail,
  toSafeResumeSummary,
  type ResumeDocument,
  type ResumeParsedData,
  type SafeResumeDetail,
  type SafeResumeSummary,
} from '../models/Resume';
import { AppError } from '../utils/AppError';
import type { UpdateResumeAnalysisInput } from '../validators/resume.validator';
import { parseResumeText } from './resumeParser.service';
import {
  deletePrivateResumeFile,
  savePrivateResumeFile,
} from './storage.service';
import { extractTextFromResume } from './textExtraction.service';

function assertValidObjectId(id: string): void {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid resume identifier.', 400, 'INVALID_RESUME_ID');
  }
}

async function findOwnedResumeOrThrow(
  userId: string,
  resumeId: string,
  includeStorageKey = false,
): Promise<ResumeDocument> {
  assertValidObjectId(resumeId);

  const query = ResumeModel.findOne({ _id: resumeId, userId });
  if (includeStorageKey) {
    query.select('+storageKey');
  }

  const resume = await query;
  if (!resume) {
    throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
  }

  return resume;
}

export async function uploadAndParseResume(
  userId: string,
  file?: Express.Multer.File,
): Promise<SafeResumeDetail> {
  const { fileType, sanitizedOriginalName } = detectAndValidateResumeFile(file);
  const buffer = file!.buffer;

  const extractedText = await extractTextFromResume(buffer, fileType);
  const parsedData = parseResumeText(extractedText);

  const { storedFileName, storageKey } = await savePrivateResumeFile(
    buffer,
    fileType,
  );

  try {
    const existingCount = await ResumeModel.countDocuments({ userId });
    const resume = await ResumeModel.create({
      userId,
      originalFileName: sanitizedOriginalName,
      storedFileName,
      fileType,
      mimeType: file!.mimetype,
      fileSize: file!.size,
      storageKey,
      extractedText,
      parsedData,
      parsingStatus: 'completed',
      isPrimary: existingCount === 0,
    });

    return toSafeResumeDetail(resume);
  } catch (error) {
    await deletePrivateResumeFile(storageKey).catch(() => undefined);
    throw error;
  }
}

export async function listUserResumes(userId: string): Promise<SafeResumeSummary[]> {
  const resumes = await ResumeModel.find({ userId })
    .select('-extractedText')
    .sort({ isPrimary: -1, createdAt: -1 });

  return resumes.map(toSafeResumeSummary);
}

export async function getUserResumeById(
  userId: string,
  resumeId: string,
): Promise<SafeResumeDetail> {
  const resume = await findOwnedResumeOrThrow(userId, resumeId);
  return toSafeResumeDetail(resume);
}

export async function getUserResumeAnalysis(
  userId: string,
  resumeId: string,
): Promise<{
  id: string;
  parsingStatus: ResumeDocument['parsingStatus'];
  parsingError?: string;
  parsedData: SafeResumeDetail['parsedData'];
}> {
  const resume = await findOwnedResumeOrThrow(userId, resumeId);
  const detail = toSafeResumeDetail(resume);

  return {
    id: detail.id,
    parsingStatus: detail.parsingStatus,
    ...(detail.parsingError ? { parsingError: detail.parsingError } : {}),
    parsedData: detail.parsedData,
  };
}

export async function updateUserResumeAnalysis(
  userId: string,
  resumeId: string,
  input: UpdateResumeAnalysisInput,
): Promise<SafeResumeDetail> {
  const resume = await findOwnedResumeOrThrow(userId, resumeId);

  const currentParsed: ResumeParsedData = resume.parsedData ?? {
    personalInfo: {},
    education: [],
    experience: [],
    projects: [],
    skills: {
      languages: [],
      frameworks: [],
      libraries: [],
      databases: [],
      tools: [],
      other: [],
    },
    isManuallyEdited: false,
  };

  if (input.personalInfo !== undefined) {
    currentParsed.personalInfo = {
      ...currentParsed.personalInfo,
      ...input.personalInfo,
    };
  }
  if (input.education !== undefined) {
    currentParsed.education = input.education;
  }
  if (input.experience !== undefined) {
    currentParsed.experience = input.experience;
  }
  if (input.projects !== undefined) {
    currentParsed.projects = input.projects;
  }
  if (input.skills !== undefined) {
    currentParsed.skills = input.skills;
  }

  currentParsed.isManuallyEdited = true;
  currentParsed.lastEditedAt = new Date();

  resume.parsedData = currentParsed;
  resume.markModified('parsedData');
  await resume.save();

  return toSafeResumeDetail(resume);
}

export async function setPrimaryResume(
  userId: string,
  resumeId: string,
): Promise<SafeResumeSummary> {
  const target = await findOwnedResumeOrThrow(userId, resumeId);

  await ResumeModel.updateMany(
    { userId, _id: { $ne: target._id }, isPrimary: true },
    { $set: { isPrimary: false } },
  );

  if (!target.isPrimary) {
    target.isPrimary = true;
    await target.save();
  }

  return toSafeResumeSummary(target);
}

export async function deleteUserResume(
  userId: string,
  resumeId: string,
): Promise<void> {
  const resume = await findOwnedResumeOrThrow(userId, resumeId, true);
  const wasPrimary = resume.isPrimary;
  const storageKey = resume.storageKey;

  await ResumeModel.deleteOne({ _id: resume._id, userId });
  await deletePrivateResumeFile(storageKey);

  if (wasPrimary) {
    const nextResume = await ResumeModel.findOne({ userId }).sort({ createdAt: -1 });
    if (nextResume) {
      nextResume.isPrimary = true;
      await nextResume.save();
    }
  }
}
