import { useState, type FormEvent } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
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
import { createJobApi } from '@/services/jobService';
import type { JobStatus, JobType } from '@/types/job';

const MAX_DESCRIPTION_CHARS = 30000;

interface JobFormErrors {
  title?: string;
  company?: string;
  applicationUrl?: string;
  description?: string;
}

export function JobCreatePage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState<JobType>('internship');
  const [status, setStatus] = useState<JobStatus>('saved');
  const [applicationUrl, setApplicationUrl] = useState('');
  const [description, setDescription] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<JobFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  function validate(): boolean {
    const errors: JobFormErrors = {};
    if (title.trim().length < 2) {
      errors.title = 'Job title must be at least 2 characters.';
    }
    if (company.trim().length < 1) {
      errors.company = 'Company name is required.';
    }
    const trimmedUrl = applicationUrl.trim();
    if (trimmedUrl) {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.applicationUrl = 'URL must start with http:// or https://.';
        }
      } catch {
        errors.applicationUrl = 'Please enter a valid URL.';
      }
    }
    if (description.trim().length < 20) {
      errors.description = 'Job description must be at least 20 characters.';
    } else if (description.length > MAX_DESCRIPTION_CHARS) {
      errors.description = `Job description must be at most ${MAX_DESCRIPTION_CHARS.toLocaleString()} characters.`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (!validate()) {
      return;
    }

    setIsSaving(true);
    try {
      const created = await createJobApi({
        title: title.trim(),
        company: company.trim(),
        ...(location.trim() ? { location: location.trim() } : {}),
        jobType,
        ...(applicationUrl.trim() ? { applicationUrl: applicationUrl.trim() } : {}),
        description: description.trim(),
        status,
      });
      navigate(`/job-matcher/${created.id}`, { replace: true });
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to save job description.'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <Link
          to="/job-matcher"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Job Matcher</span>
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Add Job Description
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Paste a target role description to automatically extract requirements and match your resume.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Details</CardTitle>
          <CardDescription>
            Required fields will be parsed deterministically upon saving.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Job Title"
                name="title"
                placeholder="e.g. Software Engineering Intern"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                error={fieldErrors.title}
                disabled={isSaving}
              />
              <Input
                label="Company"
                name="company"
                placeholder="e.g. Stripe"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                error={fieldErrors.company}
                disabled={isSaving}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Location"
                name="location"
                placeholder="e.g. Remote / San Francisco, CA"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                disabled={isSaving}
              />

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="jobType"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Employment Type
                </label>
                <select
                  id="jobType"
                  value={jobType}
                  disabled={isSaving}
                  onChange={(e) => setJobType(e.target.value as JobType)}
                  className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="internship">Internship</option>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="status"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Initial Status
                </label>
                <select
                  id="status"
                  value={status}
                  disabled={isSaving}
                  onChange={(e) => setStatus(e.target.value as JobStatus)}
                  className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="saved">Saved</option>
                  <option value="interested">Interested</option>
                  <option value="applied">Applied</option>
                </select>
              </div>
            </div>

            <Input
              label="Application URL (optional)"
              name="applicationUrl"
              type="url"
              placeholder="https://company.com/careers/role"
              value={applicationUrl}
              onChange={(e) => setApplicationUrl(e.target.value)}
              error={fieldErrors.applicationUrl}
              disabled={isSaving}
            />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="description"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Job Description
                </label>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {description.length.toLocaleString()} / {MAX_DESCRIPTION_CHARS.toLocaleString()}
                </span>
              </div>
              <textarea
                id="description"
                name="description"
                rows={10}
                placeholder="Paste the full job description, requirements, preferred skills, and responsibilities..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isSaving}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {fieldErrors.description && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {fieldErrors.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Link to="/job-matcher">
                <Button variant="outline" size="md" disabled={isSaving}>
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSaving}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save &amp; Extract Requirements
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
