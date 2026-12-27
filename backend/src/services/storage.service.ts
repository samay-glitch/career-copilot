import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env';
import type { ResumeFileType } from '../models/Resume';

export interface StoredFileResult {
  storedFileName: string;
  storageKey: string;
}

function getStorageRoot(): string {
  return path.resolve(env.RESUME_STORAGE_DIR);
}

function resolveSafeStoragePath(storageKey: string): string {
  const root = getStorageRoot();
  const safeBase = path.basename(storageKey);
  if (safeBase !== storageKey || safeBase.includes('..') || safeBase.length === 0) {
    throw new Error('Invalid storage key.');
  }
  const resolved = path.resolve(root, safeBase);
  if (!resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error('Resolved path escapes private storage root.');
  }
  return resolved;
}

export async function savePrivateResumeFile(
  buffer: Buffer,
  fileType: ResumeFileType,
): Promise<StoredFileResult> {
  const root = getStorageRoot();
  await fs.mkdir(root, { recursive: true });

  const storedFileName = `${crypto.randomUUID()}.${fileType}`;
  const targetPath = resolveSafeStoragePath(storedFileName);
  await fs.writeFile(targetPath, buffer);

  return {
    storedFileName,
    storageKey: storedFileName,
  };
}

export async function readPrivateResumeFile(storageKey: string): Promise<Buffer> {
  const targetPath = resolveSafeStoragePath(storageKey);
  return fs.readFile(targetPath);
}

export async function deletePrivateResumeFile(storageKey: string): Promise<void> {
  const targetPath = resolveSafeStoragePath(storageKey);
  try {
    await fs.unlink(targetPath);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code !== 'ENOENT') {
      throw error;
    }
  }
}
