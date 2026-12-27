import { useCallback, useEffect, useState } from 'react';
import { History, Sparkles } from 'lucide-react';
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
  analyzeResumeAIApi,
  listResumeAIAnalysesApi,
} from '@/services/aiService';
import { extractApiErrorMessage } from '@/services/authService';
import type { ResumeAIAnalysis } from '@/types/ai';
import { formatShortDate } from '@/utils/formatters';

interface ResumeAIReviewSectionProps {
  resumeId: string;
}

export function ResumeAIReviewSection({ resumeId }: ResumeAIReviewSectionProps) {
  const [analyses, setAnalyses] = useState<ResumeAIAnalysis[]>([]);
  const [selected, setSelected] = useState<ResumeAIAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await listResumeAIAnalysesApi(resumeId);
      setAnalyses(list);
      if (list.length > 0) {
        setSelected(list[0]);
      }
    } catch {
      // Non-fatal if history cannot load
    } finally {
      setIsLoading(false);
    }
  }, [resumeId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function handleRunReview() {
    if (isRunning) {
      return;
    }
    setError(null);
    setIsRunning(true);
    try {
      const created = await analyzeResumeAIApi(resumeId);
      setSelected(created);
      setAnalyses((prev) => [created, ...prev]);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to run AI resume review. Deterministic extraction remains available.',
        ),
      );
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-500" />
            <span>AI Resume Review</span>
          </CardTitle>
          <CardDescription>
            Qualitative feedback on clarity, structure, and impact (never overwrites your resume)
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          isLoading={isRunning}
          disabled={isRunning}
          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => void handleRunReview()}
        >
          {isRunning ? 'Analyzing...' : 'Run AI Review'}
        </Button>
      </CardHeader>

      <CardContent className="space-y-5">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {isLoading ? (
          <p className="text-xs text-[var(--text-muted)]">Loading AI review history...</p>
        ) : !selected ? (
          <p className="text-xs text-[var(--text-muted)]">
            No AI review generated for this resume yet. Click &quot;Run AI Review&quot; to get
            section-by-section feedback and priority improvements.
          </p>
        ) : (
          <div className="space-y-5">
            {/* Score & Summary */}
            <div className="flex flex-col gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-2xl font-bold text-[var(--text-primary)]">
                    {selected.overallScore} / 100
                  </span>
                  <Badge variant="neutral">
                    {selected.provider} • {selected.model}
                  </Badge>
                  <span className="text-xs text-[var(--text-muted)]">
                    {formatShortDate(selected.createdAt)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {selected.summary}
                </p>
              </div>
            </div>

            {/* Section Scores */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {selected.sectionScores.map((sec) => (
                <div
                  key={sec.section}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                    <span>{sec.section}</span>
                    <span>{sec.score} / 100</span>
                  </div>
                  <p className="mt-1.5 text-[var(--text-secondary)]">{sec.feedback}</p>
                </div>
              ))}
            </div>

            {/* Strengths & Weaknesses */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Strengths
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {selected.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="font-semibold text-amber-700 dark:text-amber-300">
                  Weaknesses
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {selected.weaknesses.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Priority Improvements & Suggestions */}
            {selected.priorityImprovements.length > 0 && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs">
                <p className="font-semibold text-[var(--text-primary)]">
                  Priority Improvements
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {selected.priorityImprovements.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}

            {selected.suggestions.length > 0 && (
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-[var(--text-primary)]">
                  Detailed Suggestions (Require User Confirmation)
                </p>
                <div className="space-y-2">
                  {selected.suggestions.map((sug, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {sug.section}
                        </span>
                        {sug.requiresUserConfirmation && (
                          <Badge variant="neutral">Confirm facts</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-[var(--text-muted)]">Issue: {sug.issue}</p>
                      <p className="mt-1 text-[var(--text-secondary)]">{sug.suggestion}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Review History */}
            {analyses.length > 1 && (
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <History className="h-3.5 w-3.5" />
                  <span>Previous AI Reviews ({analyses.length})</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {analyses.map((item) => (
                    <Button
                      key={item.id}
                      type="button"
                      size="sm"
                      variant={selected.id === item.id ? 'primary' : 'outline'}
                      onClick={() => setSelected(item)}
                    >
                      {formatShortDate(item.createdAt)} ({item.overallScore}/100)
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
