import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { FileUp, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { extractApiErrorMessage } from '@/services/authService';
import { useResumeStore } from '@/stores/useResumeStore';
import { cn } from '@/utils/cn';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

interface ResumeUploadCardProps {
  onUploaded?: (resumeId: string, fileName: string) => void;
}

export function ResumeUploadCard({ onUploaded }: ResumeUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadResume = useResumeStore((state) => state.uploadResume);
  const isUploading = useResumeStore((state) => state.isUploading);
  const uploadProgress = useResumeStore((state) => state.uploadProgress);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  function validateClientFile(file: File): string | null {
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const hasAllowedMime = !file.type || ALLOWED_MIME_TYPES.has(file.type);

    if (!hasAllowedExt || !hasAllowedMime) {
      return 'Unsupported file type. Please upload a PDF or DOCX document.';
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return 'File exceeds the 5 MB size limit.';
    }
    return null;
  }

  async function processFile(file: File) {
    if (isUploading) {
      return;
    }

    setUploadError(null);
    setUploadSuccess(null);

    const validationError = validateClientFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    try {
      const created = await uploadResume(file);
      setUploadSuccess(
        `Uploaded and parsed "${created.originalFileName}" (${created.skillsCount} skills detected).`,
      );
      onUploaded?.(created.id, created.originalFileName);
    } catch (error) {
      setUploadError(
        extractApiErrorMessage(error, 'Failed to upload and parse resume.'),
      );
    } finally {
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isUploading) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading) {
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload Resume</CardTitle>
        <CardDescription>
          Upload a PDF or DOCX resume (max 5 MB) for deterministic text and structure extraction.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors duration-150',
            isDragging
              ? 'border-blue-500 bg-[var(--accent-soft)]'
              : 'border-[var(--border-default)] bg-[var(--bg-canvas)]',
            isUploading && 'opacity-70',
          )}
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Drag and drop your resume here
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Supports PDF and DOCX up to 5 MB • Stored privately for your account only
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileChange}
            disabled={isUploading}
            className="sr-only"
            aria-label="Choose resume file"
          />

          <div className="mt-4">
            <Button
              variant="primary"
              size="sm"
              isLoading={isUploading}
              disabled={isUploading}
              leftIcon={<FileUp className="h-3.5 w-3.5" />}
              onClick={() => inputRef.current?.click()}
            >
              {isUploading ? 'Uploading & Parsing...' : 'Select PDF or DOCX'}
            </Button>
          </div>

          {isUploading && (
            <div className="mt-4 w-full max-w-xs space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${Math.max(uploadProgress, 10)}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {uploadProgress < 100
                  ? `Uploading (${uploadProgress}%)...`
                  : 'Extracting text and structured sections...'}
              </p>
            </div>
          )}
        </div>

        {uploadError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {uploadError}
          </div>
        )}

        {uploadSuccess && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200/80 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            {uploadSuccess}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
