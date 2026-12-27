import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Code2,
  Edit3,
  FolderGit2,
  GraduationCap,
  Plus,
  Save,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { ResumeAIReviewSection } from '@/components/resumes/ResumeAIReviewSection';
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
  getResumeByIdApi,
  updateResumeAnalysisApi,
} from '@/services/resumeService';
import { useResumeStore } from '@/stores/useResumeStore';
import type {
  ResumeDetail,
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumePersonalInfo,
  ResumeProjectItem,
  ResumeSkills,
} from '@/types/resume';
import { formatFileSize, formatShortDate } from '@/utils/formatters';

interface EditableFormState {
  personalInfo: ResumePersonalInfo;
  education: ResumeEducationItem[];
  experience: ResumeExperienceItem[];
  projects: Array<Omit<ResumeProjectItem, 'technologies'> & { technologiesText: string }>;
  skillsText: Record<keyof ResumeSkills, string>;
}

const SKILL_CATEGORY_LABELS: Array<{ key: keyof ResumeSkills; label: string }> = [
  { key: 'languages', label: 'Programming Languages' },
  { key: 'frameworks', label: 'Frameworks' },
  { key: 'libraries', label: 'Libraries' },
  { key: 'databases', label: 'Databases' },
  { key: 'tools', label: 'Developer Tools' },
  { key: 'other', label: 'Other Skills' },
];

function parseCsvTags(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function toEditableState(detail: ResumeDetail): EditableFormState {
  const { parsedData } = detail;
  return {
    personalInfo: { ...parsedData.personalInfo },
    education: parsedData.education.map((item) => ({ ...item })),
    experience: parsedData.experience.map((item) => ({ ...item })),
    projects: parsedData.projects.map((item) => ({
      name: item.name ?? '',
      description: item.description ?? '',
      technologiesText: (item.technologies ?? []).join(', '),
    })),
    skillsText: {
      languages: (parsedData.skills.languages ?? []).join(', '),
      frameworks: (parsedData.skills.frameworks ?? []).join(', '),
      libraries: (parsedData.skills.libraries ?? []).join(', '),
      databases: (parsedData.skills.databases ?? []).join(', '),
      tools: (parsedData.skills.tools ?? []).join(', '),
      other: (parsedData.skills.other ?? []).join(', '),
    },
  };
}

export function ResumeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const setPrimaryResume = useResumeStore((state) => state.setPrimaryResume);
  const deleteResume = useResumeStore((state) => state.deleteResume);
  const syncUpdatedResume = useResumeStore((state) => state.syncUpdatedResume);

  const [resume, setResume] = useState<ResumeDetail | null>(null);
  const [form, setForm] = useState<EditableFormState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) {
      setLoadError('Invalid resume identifier.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const detail = await getResumeByIdApi(id);
      setResume(detail);
      setForm(toEditableState(detail));
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, 'Unable to load resume details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleSave(event?: FormEvent) {
    event?.preventDefault();
    if (!resume || !form || !isEditing) {
      return;
    }

    setSaveError(null);
    setSaveSuccess(null);

    const email = form.personalInfo.email?.trim() ?? '';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSaveError('Please enter a valid email address in Personal Information.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateResumeAnalysisApi(resume.id, {
        personalInfo: {
          fullName: form.personalInfo.fullName?.trim() || '',
          email,
          phone: form.personalInfo.phone?.trim() || '',
          location: form.personalInfo.location?.trim() || '',
          linkedinUrl: form.personalInfo.linkedinUrl?.trim() || '',
          githubUrl: form.personalInfo.githubUrl?.trim() || '',
          portfolioUrl: form.personalInfo.portfolioUrl?.trim() || '',
        },
        education: form.education.map((item) => ({
          institution: item.institution?.trim() || '',
          degree: item.degree?.trim() || '',
          fieldOfStudy: item.fieldOfStudy?.trim() || '',
          startYear: item.startYear?.trim() || '',
          endYear: item.endYear?.trim() || '',
          grade: item.grade?.trim() || '',
        })),
        experience: form.experience.map((item) => ({
          organization: item.organization?.trim() || '',
          role: item.role?.trim() || '',
          duration: item.duration?.trim() || '',
          description: item.description?.trim() || '',
        })),
        projects: form.projects.map((item) => ({
          name: item.name?.trim() || '',
          description: item.description?.trim() || '',
          technologies: parseCsvTags(item.technologiesText),
        })),
        skills: {
          languages: parseCsvTags(form.skillsText.languages),
          frameworks: parseCsvTags(form.skillsText.frameworks),
          libraries: parseCsvTags(form.skillsText.libraries),
          databases: parseCsvTags(form.skillsText.databases),
          tools: parseCsvTags(form.skillsText.tools),
          other: parseCsvTags(form.skillsText.other),
        },
      });

      setResume(updated);
      setForm(toEditableState(updated));
      syncUpdatedResume(updated);
      setIsEditing(false);
      setSaveSuccess('Resume analysis updated and saved.');
    } catch (error) {
      setSaveError(extractApiErrorMessage(error, 'Failed to save changes.'));
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancelEdit() {
    if (resume) {
      setForm(toEditableState(resume));
    }
    setSaveError(null);
    setIsEditing(false);
  }

  async function handleSetPrimary() {
    if (!resume) {
      return;
    }
    await setPrimaryResume(resume.id);
    setResume((prev) => (prev ? { ...prev, isPrimary: true } : prev));
  }

  async function handleDelete() {
    if (!resume) {
      return;
    }
    await deleteResume(resume.id);
    navigate('/resume-analyzer', { replace: true });
  }

  if (isLoading) {
    return <LoadingState label="Loading resume details..." />;
  }

  if (loadError || !resume || !form) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link to="/resume-analyzer">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Resumes
          </Button>
        </Link>
        <EmptyState
          title="Resume unavailable"
          description={loadError ?? 'The requested resume could not be found.'}
        />
      </div>
    );
  }

  const { parsedData } = resume;

  return (
    <form onSubmit={(e) => void handleSave(e)} className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <Link
            to="/resume-analyzer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Resume Intelligence</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {resume.originalFileName}
            </h1>
            {resume.isPrimary && <Badge variant="default">Primary</Badge>}
            <Badge variant={resume.isManuallyEdited ? 'info' : 'neutral'}>
              {resume.isManuallyEdited ? 'Manually Edited' : 'Auto-Extracted'}
            </Badge>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {resume.fileType.toUpperCase()} • {formatFileSize(resume.fileSize)} • Uploaded{' '}
            {formatShortDate(resume.createdAt)}
            {parsedData.confidence?.overall !== undefined &&
              ` • Extraction confidence ${Math.round(parsedData.confidence.overall * 100)}%`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditing ? (
            <>
              <Button
                key="save-btn"
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSaving}
                leftIcon={<Save className="h-3.5 w-3.5" />}
              >
                Save Changes
              </Button>
              <Button
                key="cancel-edit-btn"
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={handleCancelEdit}
              >
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button
                key="edit-btn"
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() => {
                  setSaveSuccess(null);
                  setIsEditing(true);
                }}
              >
                Edit Extracted Data
              </Button>
              {!resume.isPrimary && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Star className="h-3.5 w-3.5" />}
                  onClick={() => void handleSetPrimary()}
                >
                  Set Primary
                </Button>
              )}
              {confirmDelete ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="bg-rose-600 hover:bg-rose-700"
                    onClick={() => void handleDelete()}
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200/80 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {saveError}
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

      {/* 1. Personal Information */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Contact and profile links detected from your resume</CardDescription>
          </div>
          <User className="h-4 w-4 text-[var(--text-muted)]" />
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                value={form.personalInfo.fullName ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, fullName: e.target.value },
                  })
                }
              />
              <Input
                label="Email"
                type="email"
                value={form.personalInfo.email ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, email: e.target.value },
                  })
                }
              />
              <Input
                label="Phone"
                value={form.personalInfo.phone ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, phone: e.target.value },
                  })
                }
              />
              <Input
                label="Location"
                value={form.personalInfo.location ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, location: e.target.value },
                  })
                }
              />
              <Input
                label="LinkedIn URL"
                value={form.personalInfo.linkedinUrl ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, linkedinUrl: e.target.value },
                  })
                }
              />
              <Input
                label="GitHub URL"
                value={form.personalInfo.githubUrl ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, githubUrl: e.target.value },
                  })
                }
              />
              <Input
                label="Portfolio URL"
                value={form.personalInfo.portfolioUrl ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    personalInfo: { ...form.personalInfo, portfolioUrl: e.target.value },
                  })
                }
              />
            </div>
          ) : (
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['Full Name', parsedData.personalInfo.fullName],
                ['Email', parsedData.personalInfo.email],
                ['Phone', parsedData.personalInfo.phone],
                ['Location', parsedData.personalInfo.location],
                ['LinkedIn', parsedData.personalInfo.linkedinUrl],
                ['GitHub', parsedData.personalInfo.githubUrl],
                ['Portfolio', parsedData.personalInfo.portfolioUrl],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
                  <dd className="mt-1 truncate font-medium text-[var(--text-primary)]">
                    {value || 'Not detected'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>

      {/* 2. Education */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Education</CardTitle>
            <CardDescription>Academic institutions, degrees, and grades</CardDescription>
          </div>
          {isEditing ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() =>
                setForm({
                  ...form,
                  education: [...form.education, {}],
                })
              }
            >
              Add Education
            </Button>
          ) : (
            <GraduationCap className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {isEditing ? (
            form.education.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No education entries. Click &quot;Add Education&quot; to add one.
              </p>
            ) : (
              form.education.map((edu, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      Education #{index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          education: form.education.filter((_, i) => i !== index),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      label="Institution"
                      value={edu.institution ?? ''}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[index] = { ...next[index], institution: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                    />
                    <Input
                      label="Degree"
                      value={edu.degree ?? ''}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[index] = { ...next[index], degree: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                    />
                    <Input
                      label="Field of Study"
                      value={edu.fieldOfStudy ?? ''}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[index] = { ...next[index], fieldOfStudy: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                    />
                    <Input
                      label="Grade / CGPA"
                      value={edu.grade ?? ''}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[index] = { ...next[index], grade: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                    />
                    <Input
                      label="Start Year"
                      value={edu.startYear ?? ''}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[index] = { ...next[index], startYear: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                    />
                    <Input
                      label="End Year"
                      value={edu.endYear ?? ''}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[index] = { ...next[index], endYear: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                    />
                  </div>
                </div>
              ))
            )
          ) : parsedData.education.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No education entries were detected in this document.
            </p>
          ) : (
            parsedData.education.map((edu, index) => (
              <div
                key={index}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {edu.institution || 'Institution not specified'}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' • ') ||
                    'Degree details not specified'}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {[
                    edu.startYear || edu.endYear
                      ? `${edu.startYear ?? '?'} – ${edu.endYear ?? '?'}`
                      : null,
                    edu.grade ? `Grade: ${edu.grade}` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 3. Experience */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Experience</CardTitle>
            <CardDescription>Internships, roles, and work history</CardDescription>
          </div>
          {isEditing ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() =>
                setForm({
                  ...form,
                  experience: [...form.experience, {}],
                })
              }
            >
              Add Experience
            </Button>
          ) : (
            <Briefcase className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {isEditing ? (
            form.experience.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No experience entries. Click &quot;Add Experience&quot; to add one.
              </p>
            ) : (
              form.experience.map((exp, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      Experience #{index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          experience: form.experience.filter((_, i) => i !== index),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Input
                      label="Role"
                      value={exp.role ?? ''}
                      onChange={(e) => {
                        const next = [...form.experience];
                        next[index] = { ...next[index], role: e.target.value };
                        setForm({ ...form, experience: next });
                      }}
                    />
                    <Input
                      label="Organization"
                      value={exp.organization ?? ''}
                      onChange={(e) => {
                        const next = [...form.experience];
                        next[index] = { ...next[index], organization: e.target.value };
                        setForm({ ...form, experience: next });
                      }}
                    />
                    <Input
                      label="Duration"
                      value={exp.duration ?? ''}
                      onChange={(e) => {
                        const next = [...form.experience];
                        next[index] = { ...next[index], duration: e.target.value };
                        setForm({ ...form, experience: next });
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={exp.description ?? ''}
                      onChange={(e) => {
                        const next = [...form.experience];
                        next[index] = { ...next[index], description: e.target.value };
                        setForm({ ...form, experience: next });
                      }}
                      className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              ))
            )
          ) : parsedData.experience.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No experience entries were detected in this document.
            </p>
          ) : (
            parsedData.experience.map((exp, index) => (
              <div
                key={index}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {exp.role || 'Role not specified'}
                    {exp.organization ? ` • ${exp.organization}` : ''}
                  </p>
                  {exp.duration && (
                    <span className="text-xs text-[var(--text-muted)]">{exp.duration}</span>
                  )}
                </div>
                {exp.description && (
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                    {exp.description}
                  </p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 4. Projects */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Projects</CardTitle>
            <CardDescription>Technical projects and detected technologies</CardDescription>
          </div>
          {isEditing ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() =>
                setForm({
                  ...form,
                  projects: [
                    ...form.projects,
                    { name: '', description: '', technologiesText: '' },
                  ],
                })
              }
            >
              Add Project
            </Button>
          ) : (
            <FolderGit2 className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {isEditing ? (
            form.projects.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No project entries. Click &quot;Add Project&quot; to add one.
              </p>
            ) : (
              form.projects.map((proj, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      Project #{index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          projects: form.projects.filter((_, i) => i !== index),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      label="Project Name"
                      value={proj.name ?? ''}
                      onChange={(e) => {
                        const next = [...form.projects];
                        next[index] = { ...next[index], name: e.target.value };
                        setForm({ ...form, projects: next });
                      }}
                    />
                    <Input
                      label="Technologies (comma-separated)"
                      value={proj.technologiesText}
                      onChange={(e) => {
                        const next = [...form.projects];
                        next[index] = { ...next[index], technologiesText: e.target.value };
                        setForm({ ...form, projects: next });
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={proj.description ?? ''}
                      onChange={(e) => {
                        const next = [...form.projects];
                        next[index] = { ...next[index], description: e.target.value };
                        setForm({ ...form, projects: next });
                      }}
                      className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              ))
            )
          ) : parsedData.projects.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No projects were detected in this document.
            </p>
          ) : (
            parsedData.projects.map((proj, index) => (
              <div
                key={index}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {proj.name || 'Untitled Project'}
                </p>
                {proj.description && (
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                    {proj.description}
                  </p>
                )}
                {proj.technologies.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {proj.technologies.map((tech) => (
                      <Badge key={tech} variant="neutral">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 5. Skills */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Skills</CardTitle>
            <CardDescription>
              Categorized technical skills (comma-separated when editing)
            </CardDescription>
          </div>
          <Code2 className="h-4 w-4 text-[var(--text-muted)]" />
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {SKILL_CATEGORY_LABELS.map(({ key, label }) => (
                <Input
                  key={key}
                  label={label}
                  placeholder="e.g. TypeScript, Python"
                  value={form.skillsText[key]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      skillsText: { ...form.skillsText, [key]: e.target.value },
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SKILL_CATEGORY_LABELS.map(({ key, label }) => {
                const items = parsedData.skills[key] ?? [];
                return (
                  <div
                    key={key}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      {label}
                    </p>
                    {items.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--text-muted)]">None detected</p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {items.map((skill) => (
                          <Badge key={skill} variant="default">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Extracted Raw Text Preview */}
      {resume.extractedTextPreview && (
        <Card>
          <CardHeader>
            <CardTitle>Extracted Text Preview</CardTitle>
            <CardDescription>
              Raw text extracted deterministically from the uploaded document
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
              {resume.extractedTextPreview}
            </pre>
          </CardContent>
        </Card>
      )}

      {/* AI Resume Review */}
      <ResumeAIReviewSection resumeId={resume.id} />
    </form>
  );
}
