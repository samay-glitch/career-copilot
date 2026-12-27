import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Edit3,
  ExternalLink,
  History,
  Save,
  Target,
  X,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { AnalysisReport } from '@/components/jobs/AnalysisReport';
import { JobAIInsightsSection } from '@/components/jobs/JobAIInsightsSection';
import { Badge } from '@/components/ui/Badge';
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
import {
  analyzeJobApi,
  getAnalysisByIdApi,
  getJobByIdApi,
  listJobAnalysesApi,
  updateJobApi,
  updateJobStatusApi,
} from '@/services/jobService';
import { useResumeStore } from '@/stores/useResumeStore';
import type {
  JobAnalysisDetail,
  JobAnalysisSummary,
  JobDetail,
  JobStatus,
  JobType,
} from '@/types/job';
import { formatShortDate } from '@/utils/formatters';

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const resumes = useResumeStore((state) => state.resumes);
  const fetchResumes = useResumeStore((state) => state.fetchResumes);

  const [job, setJob] = useState<JobDetail | null>(null);
  const [analyses, setAnalyses] = useState<JobAnalysisSummary[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<JobAnalysisDetail | null>(null);
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');

  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Edit form fields
  const [editTitle, setEditTitle] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editJobType, setEditJobType] = useState<JobType>('internship');
  const [editApplicationUrl, setEditApplicationUrl] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const syncEditForm = useCallback((detail: JobDetail) => {
    setEditTitle(detail.title);
    setEditCompany(detail.company);
    setEditLocation(detail.location ?? '');
    setEditJobType(detail.jobType);
    setEditApplicationUrl(detail.applicationUrl ?? '');
    setEditDescription(detail.description);
  }, []);

  const loadData = useCallback(async () => {
    if (!id) {
      setLoadError('Invalid job identifier.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const [jobDetail, history] = await Promise.all([
        getJobByIdApi(id),
        listJobAnalysesApi(id),
      ]);
      setJob(jobDetail);
      syncEditForm(jobDetail);
      setAnalyses(history);

      if (history.length > 0) {
        const latest = await getAnalysisByIdApi(history[0].id);
        setSelectedAnalysis(latest);
      }
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, 'Failed to load job details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id, syncEditForm]);

  useEffect(() => {
    void loadData();
    void fetchResumes();
  }, [loadData, fetchResumes]);

  useEffect(() => {
    if (!selectedResumeId && resumes.length > 0) {
      const primary = resumes.find((r) => r.isPrimary) ?? resumes[0];
      setSelectedResumeId(primary.id);
    }
  }, [resumes, selectedResumeId]);

  async function handleRunAnalysis() {
    if (!job || !selectedResumeId || isAnalyzing) {
      return;
    }

    setActionError(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeJobApi(job.id, selectedResumeId);
      setSelectedAnalysis(result);
      const updatedHistory = await listJobAnalysesApi(job.id);
      setAnalyses(updatedHistory);
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Failed to run match analysis.'));
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleSelectHistoryItem(analysisId: string) {
    setActionError(null);
    setIsLoadingAnalysis(true);
    try {
      const detail = await getAnalysisByIdApi(analysisId);
      setSelectedAnalysis(detail);
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Failed to load analysis.'));
    } finally {
      setIsLoadingAnalysis(false);
    }
  }

  async function handleStatusChange(nextStatus: JobStatus) {
    if (!job) {
      return;
    }
    setActionError(null);
    try {
      const updated = await updateJobStatusApi(job.id, nextStatus);
      setJob((prev) => (prev ? { ...prev, status: updated.status } : prev));
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Failed to update status.'));
    }
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!job || !isEditing) {
      return;
    }

    setActionError(null);
    setSaveSuccess(null);

    if (editTitle.trim().length < 2 || editCompany.trim().length < 1) {
      setActionError('Job title and company are required.');
      return;
    }
    if (editDescription.trim().length < 20) {
      setActionError('Description must be at least 20 characters.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateJobApi(job.id, {
        title: editTitle.trim(),
        company: editCompany.trim(),
        location: editLocation.trim(),
        jobType: editJobType,
        applicationUrl: editApplicationUrl.trim(),
        description: editDescription.trim(),
      });
      setJob(updated);
      syncEditForm(updated);
      setIsEditing(false);
      setSaveSuccess('Job details updated and requirements re-parsed.');
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Failed to update job.'));
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <LoadingState label="Loading job details..." />;
  }

  if (loadError || !job) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link to="/job-matcher">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Job Matcher
          </Button>
        </Link>
        <EmptyState
          title="Job not found"
          description={loadError ?? 'The requested job description could not be loaded.'}
        />
      </div>
    );
  }

  const reqs = job.extractedRequirements;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <Link
            to="/job-matcher"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Job Matcher</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {job.title}
            </h1>
            <Badge variant="neutral">{job.jobType}</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {job.company}
            {job.location ? ` • ${job.location}` : ''} • Added{' '}
            {formatShortDate(job.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={job.status}
            aria-label="Job tracking status"
            onChange={(e) => void handleStatusChange(e.target.value as JobStatus)}
            className="h-8 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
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
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <span>Application Link</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {!isEditing && (
            <Button
              key="edit-job-btn"
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
              onClick={() => {
                setSaveSuccess(null);
                setIsEditing(true);
              }}
            >
              Edit Job
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200/80 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {actionError}
        </div>
      )}

      {saveSuccess && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200/80 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          {saveSuccess}
        </div>
      )}

      {/* Edit Mode Form */}
      {isEditing && (
        <Card>
          <CardHeader>
            <CardTitle>Edit Job Description</CardTitle>
            <CardDescription>
              Updating the description automatically re-extracts job requirements.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Job Title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                <Input
                  label="Company"
                  value={editCompany}
                  onChange={(e) => setEditCompany(e.target.value)}
                />
                <Input
                  label="Location"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                />
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Employment Type
                  </label>
                  <select
                    value={editJobType}
                    onChange={(e) => setEditJobType(e.target.value as JobType)}
                    className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="internship">Internship</option>
                    <option value="full-time">Full-time</option>
                    <option value="part-time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <Input
                label="Application URL"
                value={editApplicationUrl}
                onChange={(e) => setEditApplicationUrl(e.target.value)}
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Job Description
                </label>
                <textarea
                  rows={8}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  key="cancel-job-edit"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  leftIcon={<X className="h-3.5 w-3.5" />}
                  onClick={() => {
                    syncEditForm(job);
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  key="save-job-edit"
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isSaving}
                  leftIcon={<Save className="h-3.5 w-3.5" />}
                >
                  Save Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Resume Matching Runner */}
      <Card>
        <CardHeader>
          <CardTitle>Analyze Resume Match</CardTitle>
          <CardDescription>
            Select one of your uploaded resumes to run a deterministic compatibility analysis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {resumes.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center">
              <p className="text-xs text-[var(--text-secondary)]">
                You need at least one uploaded resume to run a match analysis.
              </p>
              <Link to="/resume-analyzer">
                <Button variant="primary" size="sm">
                  Upload Resume
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                aria-label="Select resume for matching"
                className="h-9 flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {resumes.map((resume) => (
                  <option key={resume.id} value={resume.id}>
                    {resume.originalFileName}
                    {resume.isPrimary ? ' (Primary)' : ''} — {resume.skillsCount} skills
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="primary"
                size="md"
                isLoading={isAnalyzing}
                disabled={!selectedResumeId || isAnalyzing}
                leftIcon={<Target className="h-4 w-4" />}
                onClick={() => void handleRunAnalysis()}
              >
                Run Match Analysis
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Analysis Report */}
      {isLoadingAnalysis ? (
        <LoadingState label="Loading analysis report..." />
      ) : selectedAnalysis ? (
        <AnalysisReport analysis={selectedAnalysis} />
      ) : null}

      {/* AI Tailoring & Skill-Gap Insights */}
      <JobAIInsightsSection
        jobId={job.id}
        jobTitle={job.title}
        selectedResumeId={selectedResumeId}
      />

      {/* Analysis History */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Analysis History</CardTitle>
            <CardDescription>
              Compare previous match runs across different resumes
            </CardDescription>
          </div>
          <History className="h-4 w-4 text-[var(--text-muted)]" />
        </CardHeader>
        <CardContent className="p-0">
          {analyses.length === 0 ? (
            <p className="p-5 text-xs text-[var(--text-muted)]">
              No analyses run for this job yet. Select a resume above to generate your first report.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {analyses.map((item) => {
                const isSelected = selectedAnalysis?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {item.resumeFileName}
                        </span>
                        <Badge variant={item.overallScore >= 75 ? 'success' : item.overallScore >= 50 ? 'default' : 'warning'}>
                          {item.overallScore} / 100
                        </Badge>
                        {isSelected && <Badge variant="info">Viewing</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {formatShortDate(item.analyzedAt)} • {item.matchedSkillsCount} matched •{' '}
                        {item.missingRequiredSkillsCount} missing required
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isSelected}
                      onClick={() => void handleSelectHistoryItem(item.id)}
                    >
                      {isSelected ? 'Selected' : 'View Report'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Extracted Job Requirements */}
      <Card>
        <CardHeader>
          <CardTitle>Extracted Job Requirements</CardTitle>
          <CardDescription>
            Automatically parsed from the saved job description
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 text-xs">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">Required Skills</p>
              {reqs.requiredSkills.length === 0 ? (
                <p className="mt-2 text-[var(--text-muted)]">None explicitly detected.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {reqs.requiredSkills.map((s) => (
                    <Badge key={s} variant="default">
                      {s}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">Preferred Skills</p>
              {reqs.preferredSkills.length === 0 ? (
                <p className="mt-2 text-[var(--text-muted)]">None explicitly detected.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {reqs.preferredSkills.map((s) => (
                    <Badge key={s} variant="neutral">
                      {s}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">Qualifications</p>
              {reqs.qualifications.length === 0 ? (
                <p className="mt-2 text-[var(--text-muted)]">None detected.</p>
              ) : (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {reqs.qualifications.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">
                Experience Requirements
              </p>
              {reqs.experienceRequirements.length === 0 ? (
                <p className="mt-2 text-[var(--text-muted)]">None detected.</p>
              ) : (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {reqs.experienceRequirements.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {reqs.responsibilities.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">Responsibilities</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                {reqs.responsibilities.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {reqs.keywords.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">Extracted Keywords</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {reqs.keywords.map((kw) => (
                  <Badge key={kw} variant="neutral">
                    {kw}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Original Description */}
      <Card>
        <CardHeader>
          <CardTitle>Original Job Description</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
            {job.description}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
