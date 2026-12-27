import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckSquare, Map, Plus, Square, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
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
import {
  createRoadmapApi,
  deleteRoadmapApi,
  listRoadmapsApi,
  updateRoadmapProgressApi,
} from '@/services/aiService';
import { extractApiErrorMessage } from '@/services/authService';
import { useJobStore } from '@/stores/useJobStore';
import { useResumeStore } from '@/stores/useResumeStore';
import type { LearningRoadmap } from '@/types/ai';
import { formatShortDate } from '@/utils/formatters';

export function LearningRoadmapPage() {
  const resumes = useResumeStore((state) => state.resumes);
  const fetchResumes = useResumeStore((state) => state.fetchResumes);
  const jobs = useJobStore((state) => state.jobs);
  const fetchJobs = useJobStore((state) => state.fetchJobs);

  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [selected, setSelected] = useState<LearningRoadmap | null>(null);
  const [targetRole, setTargetRole] = useState('');
  const [jobId, setJobId] = useState('');
  const [resumeId, setResumeId] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [list] = await Promise.all([
        listRoadmapsApi(),
        fetchResumes(),
        fetchJobs(),
      ]);
      setRoadmaps(list);
      if (list.length > 0) {
        setSelected(list[0]);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load learning roadmaps.'));
    } finally {
      setIsLoading(false);
    }
  }, [fetchResumes, fetchJobs]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (targetRole.trim().length < 2) {
      setError('Please enter a target role (at least 2 characters).');
      return;
    }

    setIsGenerating(true);
    try {
      const created = await createRoadmapApi({
        targetRole: targetRole.trim(),
        ...(jobId ? { jobId } : {}),
        ...(resumeId ? { resumeId } : {}),
      });
      setRoadmaps((prev) => [created, ...prev]);
      setSelected(created);
      setTargetRole('');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to generate learning roadmap.'));
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleToggleTask(taskId: string, completed: boolean) {
    if (!selected) {
      return;
    }
    setError(null);
    try {
      const updated = await updateRoadmapProgressApi(selected.id, taskId, completed);
      setSelected(updated);
      setRoadmaps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update task progress.'));
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await deleteRoadmapApi(id);
      const next = roadmaps.filter((r) => r.id !== id);
      setRoadmaps(next);
      if (selected?.id === id) {
        setSelected(next[0] ?? null);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete roadmap.'));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Learning Roadmap
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Generate structured, indicative study plans tailored to your target roles and skill gaps.
        </p>
      </div>

      {/* Create Roadmap Form */}
      <Card>
        <CardHeader>
          <CardTitle>Generate Personalized Roadmap</CardTitle>
          <CardDescription>
            Optionally link a saved job and uploaded resume to target specific missing skills
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Input
                label="Target Role"
                placeholder="e.g. Backend Software Engineer Intern"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                disabled={isGenerating}
              />

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Target Job (optional)
                </label>
                <select
                  value={jobId}
                  onChange={(e) => setJobId(e.target.value)}
                  disabled={isGenerating}
                  className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">None selected</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} — {j.company}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Baseline Resume (optional)
                </label>
                <select
                  value={resumeId}
                  onChange={(e) => setResumeId(e.target.value)}
                  disabled={isGenerating}
                  className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">None selected</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.originalFileName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isGenerating}
                disabled={isGenerating}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Generate Roadmap
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading roadmaps..." />
      ) : roadmaps.length === 0 ? (
        <EmptyState
          icon={<Map className="h-5 w-5" />}
          title="No learning roadmaps yet"
          description="Enter a target role above to generate an ordered, task-tracked study roadmap."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Saved Roadmaps List */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Your Roadmaps ({roadmaps.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {roadmaps.map((rm) => (
                <div
                  key={rm.id}
                  className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-[var(--bg-hover)]/40"
                >
                  <button
                    type="button"
                    onClick={() => setSelected(rm)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {rm.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {rm.progress}% complete • {formatShortDate(rm.createdAt)}
                    </p>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${rm.title}`}
                    onClick={() => void handleDelete(rm.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Selected Roadmap Detail */}
          {selected && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{selected.title}</CardTitle>
                  <Badge variant={selected.status === 'completed' ? 'success' : 'default'}>
                    {selected.progress}% Complete
                  </Badge>
                </div>
                <CardDescription>
                  Target Role: {selected.targetRole} • Indicative Duration:{' '}
                  {selected.estimatedDuration}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 text-xs">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${selected.progress}%` }}
                  />
                </div>

                <p className="leading-relaxed text-[var(--text-secondary)]">
                  {selected.currentSkillAssessment}
                </p>

                <div className="space-y-4">
                  {selected.stages.map((stage) => (
                    <div
                      key={stage.order}
                      className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          Stage {stage.order}: {stage.title}
                        </p>
                        <Badge variant="neutral">{stage.estimatedDuration}</Badge>
                      </div>

                      {stage.topics.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {stage.topics.map((topic) => (
                            <Badge key={topic} variant="neutral">
                              {topic}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {stage.projectMilestone && (
                        <p className="mt-2 text-[var(--text-secondary)]">
                          <span className="font-semibold">Project Milestone:</span>{' '}
                          {stage.projectMilestone}
                        </p>
                      )}

                      <div className="mt-3 space-y-2">
                        {stage.tasks.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => void handleToggleTask(task.id, !task.completed)}
                            className="flex w-full items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-left transition-colors hover:bg-[var(--bg-hover)]/40 cursor-pointer"
                          >
                            {task.completed ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                            )}
                            <div>
                              <p
                                className={
                                  task.completed
                                    ? 'font-medium text-[var(--text-muted)] line-through'
                                    : 'font-medium text-[var(--text-primary)]'
                                }
                              >
                                {task.title}
                              </p>
                              {task.description && (
                                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                  {task.description}
                                </p>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-[var(--text-muted)]">
                  {selected.disclaimer}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
