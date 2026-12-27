import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { ResumeUploadCard } from '@/components/resumes/ResumeUploadCard';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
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
import type { ParsingStatus } from '@/types/resume';
import { formatFileSize, formatShortDate } from '@/utils/formatters';

const PARSING_BADGE_MAP: Record<
  ParsingStatus,
  { label: string; variant: BadgeVariant }
> = {
  completed: { label: 'Completed', variant: 'success' },
  processing: { label: 'Processing', variant: 'info' },
  pending: { label: 'Pending', variant: 'neutral' },
  failed: { label: 'Failed', variant: 'danger' },
};

export function ResumeAnalyzerPage() {
  const resumes = useResumeStore((state) => state.resumes);
  const isLoadingList = useResumeStore((state) => state.isLoadingList);
  const error = useResumeStore((state) => state.error);
  const fetchResumes = useResumeStore((state) => state.fetchResumes);
  const setPrimaryResume = useResumeStore((state) => state.setPrimaryResume);
  const deleteResume = useResumeStore((state) => state.deleteResume);

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    void fetchResumes();
  }, [fetchResumes]);

  const primaryResume = resumes.find((item) => item.isPrimary) ?? null;
  const latestResume =
    [...resumes].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0] ?? null;

  async function handleSetPrimary(id: string) {
    setActionError(null);
    setBusyId(id);
    try {
      await setPrimaryResume(id);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, 'Failed to set primary resume.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete(id: string) {
    setActionError(null);
    setBusyId(id);
    try {
      await deleteResume(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, 'Failed to delete resume.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Resume Intelligence
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Upload PDF or DOCX resumes, inspect deterministic extractions, and manage your primary profile.
        </p>
      </div>

      {/* Overview Stats */}
      <section aria-label="Resume overview" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Total Uploaded Resumes
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <FileText className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {resumes.length}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Stored privately in your workspace
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Primary Resume
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 truncate text-base font-semibold tracking-tight text-[var(--text-primary)]">
              {primaryResume ? primaryResume.originalFileName : 'None selected'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {primaryResume
                ? `${primaryResume.fileType.toUpperCase()} • ${primaryResume.skillsCount} skills`
                : 'Upload a resume to set your primary'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Latest Upload
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 truncate text-base font-semibold tracking-tight text-[var(--text-primary)]">
              {latestResume ? formatShortDate(latestResume.createdAt) : 'No uploads yet'}
            </p>
            <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
              {latestResume ? latestResume.originalFileName : 'PDF or DOCX supported'}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Upload Dropzone */}
      <ResumeUploadCard />

      {(error || actionError) && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200/80 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {actionError ?? error}
        </div>
      )}

      {/* Resume List */}
      <Card>
        <CardHeader>
          <CardTitle>Your Resumes</CardTitle>
          <CardDescription>
            Review extracted data, switch your primary resume, or remove older versions.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoadingList ? (
            <LoadingState label="Loading your resumes..." />
          ) : resumes.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Upload className="h-5 w-5" />}
                title="No resumes uploaded yet"
                description="Upload a PDF or DOCX resume above to extract personal details, education, experience, projects, and technical skills."
              />
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {resumes.map((resume) => {
                const statusMeta = PARSING_BADGE_MAP[resume.parsingStatus];
                const isBusy = busyId === resume.id;
                const isConfirmingDelete = confirmDeleteId === resume.id;

                return (
                  <div
                    key={resume.id}
                    className="flex flex-col gap-4 px-5 py-4 transition-colors duration-150 hover:bg-[var(--bg-hover)]/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/resume-analyzer/${resume.id}`}
                          className="truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] hover:underline"
                        >
                          {resume.originalFileName}
                        </Link>
                        {resume.isPrimary && <Badge variant="default">Primary</Badge>}
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        {resume.isManuallyEdited && (
                          <Badge variant="neutral">Edited</Badge>
                        )}
                      </div>

                      <p className="text-xs text-[var(--text-muted)]">
                        {resume.fileType.toUpperCase()} • {formatFileSize(resume.fileSize)} •
                        Uploaded {formatShortDate(resume.createdAt)} • {resume.skillsCount} skills
                      </p>

                      {resume.parsingError && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">
                          {resume.parsingError}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/resume-analyzer/${resume.id}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          View &amp; Edit
                        </Button>
                      </Link>

                      {!resume.isPrimary && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          isLoading={isBusy && !isConfirmingDelete}
                          leftIcon={<Star className="h-3.5 w-3.5" />}
                          onClick={() => void handleSetPrimary(resume.id)}
                        >
                          Set Primary
                        </Button>
                      )}

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500"
                            isLoading={isBusy}
                            onClick={() => void handleConfirmDelete(resume.id)}
                          >
                            Confirm Delete
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          aria-label={`Delete ${resume.originalFileName}`}
                          onClick={() => setConfirmDeleteId(resume.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
