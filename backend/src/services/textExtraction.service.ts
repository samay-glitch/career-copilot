import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import type { ResumeFileType } from '../models/Resume';
import { AppError } from '../utils/AppError';

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\t\f\v]+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text ?? '';
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return result.value ?? '';
}

export async function extractTextFromResume(
  buffer: Buffer,
  fileType: ResumeFileType,
): Promise<string> {
  let rawText: string;

  try {
    rawText =
      fileType === 'pdf'
        ? await extractPdfText(buffer)
        : await extractDocxText(buffer);
  } catch {
    throw new AppError(
      'The uploaded document appears to be corrupted or unreadable.',
      422,
      'DOCUMENT_PARSE_ERROR',
    );
  }

  const normalized = normalizeExtractedText(rawText);
  if (!normalized || normalized.length < 10) {
    throw new AppError(
      'No readable text could be extracted from this document. Scanned or image-only files are not supported.',
      422,
      'NO_EXTRACTABLE_TEXT',
    );
  }

  return normalized;
}
