import { useEffect, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { extractApiErrorMessage } from '@/services/authService';
import { useJobStore } from '@/stores/useJobStore';
import type { JobStatus } from '@/types/job';
import { formatShortDate } from '@/utils/formatters';

const STATUS_BADGE_MAP: Record<
  JobStatus,
  { label: string; variant: BadgeVariant }
> = {
  saved: { label: 'Saved', variant: 'neutral' },
  interested: { label: 'Interested', variant: 'info' },
  applied: { label: 'Applied', variant: 'success' },
  archived: { label: 'Archived', variant: 'warning' },
};

export function JobMatcherPage() {
  const jobs = useJobStore((state) => state.jobs);
  const isLoading = useJobStore((state) => state.isLoading);
  const error = useJobStore((state) => state.error);
  const fetchJobs = useJobStore((state) => state.fetchJobs);
  const updateStatus = useJobStore((state) => state.updateStatus);
  const deleteJob = useJobStore((state) => state.deleteJob);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | JobStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  const interestedCount = jobs.filter((j) => j.status === 'interested').length;
  const appliedCount = jobs.filter((j) => j.status === 'applied').length;
  const latestJob = jobs[0] ?? null;

  const filteredJobs = jobs.filter((job) => {
    if (statusFilter !== 'all' && job.status !== statusFilter) {
      return false;
    }
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.trim().toLowerCase();
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        (job.location?.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  async function handleStatusChange(id: string, nextStatus: JobStatus) {
    setActionError(null);
    setBusyId(id);
    try {
      await updateStatus(id, nextStatus);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, 'Failed to update job status.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setActionError(null);
    setBusyId(id);
    try {
      await deleteJob(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, 'Failed to delete job.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Job Matcher
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Save internship and job descriptions, extract requirements, and compare your resumes.
          </p>
        </div>

        <Link to="/job-matcher/new">
          <Button variant="primary" size="md" leftIcon={<Plus className="h-4 w-4" />}>
            Add Job Description
          </Button>
        </Link>
      </div>

      {/* Overview Stats */}
      <section aria-label="Jobs overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Total Saved Jobs
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Bookmark className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {jobs.length}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">In your workspace</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Marked Interested
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Sparkles className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {interestedCount}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Shortlisted roles</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Applications Submitted
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {appliedCount}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Marked as applied</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Recently Added
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Briefcase className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 truncate text-base font-semibold tracking-tight text-[var(--text-primary)]">
              {latestJob ? latestJob.company : 'None yet'}
            </p>
            <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
              {latestJob ? latestJob.title : 'Add a job to begin matching'}
            </p>
          </CardContent>
        </Card>
      </section>

      {(error || actionError) && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200/80 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {actionError ?? error}
        </div>
      )}

      {/* Search, Filter & Job List */}
      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Saved Job Descriptions</CardTitle>
            <CardDescription>
              Filter by status or search by title, company, and location
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="w-full sm:w-56">
              <Input
                placeholder="Search title or company..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-3.5 w-3.5" />}
                aria-label="Search saved jobs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | JobStatus)}
              aria-label="Filter jobs by status"
              className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Statuses</option>
              <option value="saved">Saved</option>
              <option value="interested">Interested</option>
              <option value="applied">Applied</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <LoadingState label="Loading saved jobs..." />
          ) : filteredJobs.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Target className="h-5 w-5" />}
                title={jobs.length === 0 ? 'No job descriptions saved yet' : 'No matching jobs'}
                description={
                  jobs.length === 0
                    ? 'Paste a target internship or job description to extract skills and compare it against your uploaded resumes.'
                    : 'Try adjusting your search query or status filter.'
                }
                action={
                  jobs.length === 0 ? (
                    <Link to="/job-matcher/new">
                      <Button variant="primary" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                        Add Job Description
                      </Button>
                    </Link>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredJobs.map((job) => {
                const statusMeta = STATUS_BADGE_MAP[job.status];
                const isBusy = busyId === job.id;
                const isConfirming = confirmDeleteId === job.id;

                return (
                  <div
                    key={job.id}
                    className="flex flex-col gap-4 px-5 py-4 transition-colors duration-150 hover:bg-[var(--bg-hover)]/40 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/job-matcher/${job.id}`}
                          className="truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] hover:underline"
                        >
                          {job.title}
                        </Link>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        <Badge variant="neutral">{job.jobType}</Badge>
                      </div>

                      <p className="text-xs text-[var(--text-secondary)]">
                        {job.company}
                        {job.location ? ` • ${job.location}` : ''} • Added{' '}
                        {formatShortDate(job.createdAt)}
                      </p>

                      <p className="text-xs text-[var(--text-muted)]">
                        {job.requiredSkillsCount} required skills • {job.preferredSkillsCount} preferred skills
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={job.status}
                        disabled={isBusy}
                        aria-label={`Status for ${job.title}`}
                        onChange={(e) =>
                          void handleStatusChange(job.id, e.target.value as JobStatus)
                        }
                        className="h-8 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
                      >
                        <option value="saved">Saved</option>
                        <option value="interested">Interested</option>
                        <option value="applied">Applied</option>
                        <option value="archived">Archived</option>
                      </select>

                      {job.applicationUrl && (
                        <a
                          href={job.applicationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <span>Posting</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}

                      <Link to={`/job-matcher/${job.id}`}>
                        <Button variant="primary" size="sm" leftIcon={<Target className="h-3.5 w-3.5" />}>
                          Analyze &amp; Details
                        </Button>
                      </Link>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-rose-600 hover:bg-rose-700"
                            isLoading={isBusy}
                            onClick={() => void handleDelete(job.id)}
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
                          aria-label={`Delete ${job.title}`}
                          onClick={() => setConfirmDeleteId(job.id)}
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
