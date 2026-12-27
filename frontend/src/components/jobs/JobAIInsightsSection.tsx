import { useCallback, useEffect, useState } from 'react';
import { Compass, Map, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import {
  analyzeSkillGapApi,
  createRoadmapApi,
  listTailorHistoryApi,
  tailorJobResumeApi,
} from '@/services/aiService';
import { extractApiErrorMessage } from '@/services/authService';
import type { ResumeTailoring, SkillGapAnalysisResult } from '@/types/ai';
import { formatShortDate } from '@/utils/formatters';

interface JobAIInsightsSectionProps {
  jobId: string;
  jobTitle: string;
  selectedResumeId: string;
}

export function JobAIInsightsSection({
  jobId,
  jobTitle,
  selectedResumeId,
}: JobAIInsightsSectionProps) {
  const navigate = useNavigate();

  const [tailoringHistory, setTailoringHistory] = useState<ResumeTailoring[]>([]);
  const [selectedTailoring, setSelectedTailoring] = useState<ResumeTailoring | null>(null);
  const [skillGap, setSkillGap] = useState<SkillGapAnalysisResult | null>(null);

  const [isTailoring, setIsTailoring] = useState(false);
  const [isAnalyzingGap, setIsAnalyzingGap] = useState(false);
  const [isCreatingRoadmap, setIsCreatingRoadmap] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const list = await listTailorHistoryApi(jobId);
      setTailoringHistory(list);
      if (list.length > 0) {
        setSelectedTailoring(list[0]);
      }
    } catch {
      // Non-fatal
    }
  }, [jobId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function handleRunTailoring() {
    if (!selectedResumeId || isTailoring) {
      return;
    }
    setError(null);
    setIsTailoring(true);
    try {
      const result = await tailorJobResumeApi(jobId, selectedResumeId);
      setSelectedTailoring(result);
      setTailoringHistory((prev) => [result, ...prev]);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to generate AI tailoring. Deterministic match results remain available.',
        ),
      );
    } finally {
      setIsTailoring(false);
    }
  }

  async function handleRunSkillGap() {
    if (!selectedResumeId || isAnalyzingGap) {
      return;
    }
    setError(null);
    setIsAnalyzingGap(true);
    try {
      const result = await analyzeSkillGapApi(jobId, selectedResumeId);
      setSkillGap(result);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to analyze skill gaps.'));
    } finally {
      setIsAnalyzingGap(false);
    }
  }

  async function handleGenerateRoadmap() {
    if (isCreatingRoadmap) {
      return;
    }
    setError(null);
    setIsCreatingRoadmap(true);
    try {
      await createRoadmapApi({
        targetRole: jobTitle,
        jobId,
        ...(selectedResumeId ? { resumeId: selectedResumeId } : {}),
      });
      navigate('/learning-roadmap');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to generate learning roadmap.'));
    } finally {
      setIsCreatingRoadmap(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-500" />
            <span>AI Tailoring &amp; Skill-Gap Insights</span>
          </CardTitle>
          <CardDescription>
            Grounded in your selected resume and deterministic match baseline (never auto-edits your resume)
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!selectedResumeId || isTailoring}
            isLoading={isTailoring}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() => void handleRunTailoring()}
          >
            Tailor Resume
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!selectedResumeId || isAnalyzingGap}
            isLoading={isAnalyzingGap}
            leftIcon={<Compass className="h-3.5 w-3.5" />}
            onClick={() => void handleRunSkillGap()}
          >
            Skill-Gap Analysis
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isCreatingRoadmap}
            isLoading={isCreatingRoadmap}
            leftIcon={<Map className="h-3.5 w-3.5" />}
            onClick={() => void handleGenerateRoadmap()}
          >
            Generate Roadmap
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 text-xs">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {!selectedTailoring && !skillGap && (
          <p className="text-[var(--text-muted)]">
            Select a resume above and run &quot;Tailor Resume&quot; or &quot;Skill-Gap Analysis&quot; for
            AI-assisted guidance grounded in your actual resume and job match results.
          </p>
        )}

        {selectedTailoring && (
          <div className="space-y-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Tailoring Suggestions ({selectedTailoring.resumeFileName})
              </p>
              <Badge variant="neutral">
                {formatShortDate(selectedTailoring.createdAt)}
              </Badge>
            </div>
            <p className="leading-relaxed text-[var(--text-secondary)]">
              {selectedTailoring.summary}
            </p>

            {selectedTailoring.supportedChanges.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Supported Changes (Grounded in Your Resume)
                </p>
                {selectedTailoring.supportedChanges.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <p className="font-semibold text-[var(--text-primary)]">
                      {item.section} — {item.targetItem}
                    </p>
                    <p className="mt-1 text-[var(--text-secondary)]">{item.suggestion}</p>
                    <p className="mt-1 text-[var(--text-muted)]">Why: {item.rationale}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="font-semibold text-amber-700 dark:text-amber-300">
                  Missing Information (Needs Your Input)
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {selectedTailoring.missingInformation.length === 0 ? (
                    <li>None flagged.</li>
                  ) : (
                    selectedTailoring.missingInformation.map((m) => <li key={m}>{m}</li>)
                  )}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-rose-700 dark:text-rose-300">
                  Genuine Skill Gaps
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selectedTailoring.genuineSkillGaps.length === 0 ? (
                    <span className="text-[var(--text-muted)]">None identified.</span>
                  ) : (
                    selectedTailoring.genuineSkillGaps.map((g) => (
                      <Badge key={g} variant="danger">
                        {g}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
            </div>

            {tailoringHistory.length > 1 && (
              <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                {tailoringHistory.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="sm"
                    variant={selectedTailoring.id === item.id ? 'primary' : 'outline'}
                    onClick={() => setSelectedTailoring(item)}
                  >
                    {item.resumeFileName} ({formatShortDate(item.createdAt)})
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {skillGap && (
          <div className="space-y-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Skill-Gap Analysis
              </p>
              <Badge variant="default">
                Baseline: {skillGap.deterministicBaseline.overallScore}/100
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {skillGap.aiAnalysis.prioritySkills.map((item) => (
                <div
                  key={item.skill}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {item.skill}
                    </span>
                    <div className="flex items-center gap-1">
                      <Badge
                        variant={
                          item.priority === 'high'
                            ? 'danger'
                            : item.priority === 'medium'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {item.priority}
                      </Badge>
                      <Badge variant="neutral">{item.difficulty}</Badge>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[var(--text-secondary)]">{item.reason}</p>
                </div>
              ))}
            </div>

            {skillGap.aiAnalysis.projectIdeas.length > 0 && (
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  Project Ideas to Demonstrate Missing Skills
                </p>
                <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {skillGap.aiAnalysis.projectIdeas.map((proj) => (
                    <div
                      key={proj.title}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">
                        {proj.title}
                      </p>
                      <p className="mt-1 text-[var(--text-secondary)]">{proj.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-[var(--text-muted)]">{skillGap.disclaimer}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
