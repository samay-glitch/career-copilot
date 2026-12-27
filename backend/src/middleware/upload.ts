import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import type { ResumeFileType } from '../models/Resume';
import { AppError } from '../utils/AppError';

const PDF_MIME = 'application/pdf';
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx']);
const ALLOWED_MIMES = new Set([PDF_MIME, DOCX_MIME]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.RESUME_MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(file.mimetype)) {
      callback(
        new AppError(
          'Only PDF and DOCX files are supported.',
          400,
          'UNSUPPORTED_FILE_TYPE',
        ),
      );
      return;
    }
    callback(null, true);
  },
});

export function resumeUploadMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const singleUpload = upload.single('resume');
  singleUpload(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            `Resume file exceeds the maximum allowed size of ${Math.floor(env.RESUME_MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB.`,
            413,
            'FILE_TOO_LARGE',
          ),
        );
        return;
      }
      next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
      return;
    }

    next(err);
  });
}

export function detectAndValidateResumeFile(file?: Express.Multer.File): {
  fileType: ResumeFileType;
  sanitizedOriginalName: string;
} {
  if (!file) {
    throw new AppError('Resume file is required.', 400, 'FILE_REQUIRED');
  }

  if (!file.buffer || file.buffer.length === 0 || file.size === 0) {
    throw new AppError('Uploaded file is empty.', 400, 'EMPTY_FILE');
  }

  const ext = path.extname(file.originalname).toLowerCase();
  const baseName = path.basename(file.originalname).trim() || `resume${ext}`;
  const sanitizedOriginalName = baseName.slice(0, 255);

  if (ext === '.pdf' && file.mimetype === PDF_MIME) {
    const pdfHeader = file.buffer.subarray(0, 5).toString('ascii');
    if (pdfHeader !== '%PDF-') {
      throw new AppError(
        'File content does not match a valid PDF document.',
        400,
        'INVALID_FILE_FORMAT',
      );
    }
    return { fileType: 'pdf', sanitizedOriginalName };
  }

  if (ext === '.docx' && file.mimetype === DOCX_MIME) {
    // DOCX files are ZIP archives starting with PK\x03\x04
    const isZip =
      file.buffer.length >= 4 &&
      file.buffer[0] === 0x50 &&
      file.buffer[1] === 0x4b &&
      file.buffer[2] === 0x03 &&
      file.buffer[3] === 0x04;

    if (!isZip) {
      throw new AppError(
        'File content does not match a valid DOCX document.',
        400,
        'INVALID_FILE_FORMAT',
      );
    }
    return { fileType: 'docx', sanitizedOriginalName };
  }

  throw new AppError(
    'Only PDF and DOCX files are supported.',
    400,
    'UNSUPPORTED_FILE_TYPE',
  );
}
