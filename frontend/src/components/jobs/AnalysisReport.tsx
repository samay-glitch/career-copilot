import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  Info,
  Lightbulb,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import type { JobAnalysisDetail } from '@/types/job';
import { formatShortDate } from '@/utils/formatters';

interface AnalysisReportProps {
  analysis: JobAnalysisDetail;
}

const DIMENSION_LABELS: Array<{
  key: keyof JobAnalysisDetail['scoreBreakdown'];
  label: string;
}> = [
  { key: 'requiredSkills', label: 'Required Skills' },
  { key: 'preferredSkills', label: 'Preferred Skills' },
  { key: 'experienceRelevance', label: 'Experience Relevance' },
  { key: 'educationAndQualifications', label: 'Education & Qualifications' },
  { key: 'keywordRelevance', label: 'Keyword Relevance' },
];

function getScoreTone(score: number): {
  barClass: string;
  label: string;
} {
  if (score >= 75) {
    return {
      barClass: 'bg-emerald-600 dark:bg-emerald-500',
      label: 'Strong alignment',
    };
  }
  if (score >= 50) {
    return {
      barClass: 'bg-blue-600 dark:bg-blue-500',
      label: 'Moderate alignment',
    };
  }
  return {
    barClass: 'bg-amber-500 dark:bg-amber-400',
    label: 'Gaps identified',
  };
}

export function AnalysisReport({ analysis }: AnalysisReportProps) {
  const tone = getScoreTone(analysis.overallScore);

  return (
    <div className="space-y-6">
      {/* Overall Match Score */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Match Score Overview</CardTitle>
            <CardDescription>
              Resume: {analysis.resumeFileName} • Analyzed{' '}
              {formatShortDate(analysis.analyzedAt)}
            </CardDescription>
          </div>
          <Badge variant={analysis.overallScore >= 75 ? 'success' : analysis.overallScore >= 50 ? 'default' : 'warning'}>
            {tone.label}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold tracking-tight text-[var(--text-primary)]">
                {analysis.overallScore}
              </span>
              <span className="text-sm font-medium text-[var(--text-muted)]">/ 100</span>
            </div>
            <div className="w-full max-w-md space-y-1.5">
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${tone.barClass}`}
                  style={{ width: `${analysis.overallScore}%` }}
                />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {analysis.matchedSkills.length} matched skills •{' '}
                {analysis.missingRequiredSkills.length} missing required skills
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
            <span>{analysis.disclaimer}</span>
          </div>
        </CardContent>
      </Card>

      {/* Score Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Score Breakdown</CardTitle>
          <CardDescription>
            Weighted evaluation across five transparent dimensions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {DIMENSION_LABELS.map(({ key, label }) => {
            const dim = analysis.scoreBreakdown[key];
            const pct = dim.maxScore > 0 ? Math.round((dim.score / dim.maxScore) * 100) : 0;
            return (
              <div
                key={key}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {label}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      ({dim.weight}% weight)
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {dim.score} / {dim.maxScore}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">{dim.explanation}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Skill Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Matched Skills</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent>
            {analysis.matchedSkills.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No matching skills detected.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {analysis.matchedSkills.map((skill) => (
                  <Badge key={skill} variant="success">
                    {skill}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Missing Required Skills</CardTitle>
            <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </CardHeader>
          <CardContent>
            {analysis.missingRequiredSkills.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                All extracted required skills are present.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {analysis.missingRequiredSkills.map((skill) => (
                  <Badge key={skill} variant="danger">
                    {skill}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Missing Preferred Skills</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            {analysis.missingPreferredSkills.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No missing preferred skills detected.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {analysis.missingPreferredSkills.map((skill) => (
                  <Badge key={skill} variant="warning">
                    {skill}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Qualifications & Experience */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Qualification Comparison</CardTitle>
              <CardDescription>Education &amp; degree alignment</CardDescription>
            </div>
            <Award className="h-4 w-4 text-[var(--text-muted)]" />
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-[var(--text-secondary)]">
                Relevant Resume Education
              </p>
              {analysis.relevantEducation.length === 0 ? (
                <p className="mt-1 text-[var(--text-muted)]">No education entries detected.</p>
              ) : (
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-primary)]">
                  {analysis.relevantEducation.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            {analysis.matchedQualifications.length > 0 && (
              <div>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Matched Qualifications
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {analysis.matchedQualifications.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.missingQualifications.length > 0 && (
              <div>
                <p className="font-semibold text-rose-700 dark:text-rose-300">
                  Unconfirmed Qualifications
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {analysis.missingQualifications.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Experience Analysis</CardTitle>
              <CardDescription>{analysis.experienceAnalysis.summary}</CardDescription>
            </div>
            <Briefcase className="h-4 w-4 text-[var(--text-muted)]" />
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-[var(--text-secondary)]">
                Matching Responsibilities &amp; Requirements
              </p>
              {analysis.experienceAnalysis.matchingResponsibilities.length === 0 ? (
                <p className="mt-1 text-[var(--text-muted)]">
                  No direct responsibility keyword overlap detected.
                </p>
              ) : (
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {analysis.experienceAnalysis.matchingResponsibilities.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </div>

            {analysis.experienceAnalysis.missingExperienceRequirements.length > 0 && (
              <div>
                <p className="font-semibold text-amber-700 dark:text-amber-300">
                  Weakly Supported or Missing Requirements
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {analysis.experienceAnalysis.missingExperienceRequirements.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Actionable Recommendations */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Actionable Recommendations</CardTitle>
            <CardDescription>
              Fact-based suggestions derived from extracted gaps (never fabricated)
            </CardDescription>
          </div>
          <Lightbulb className="h-4 w-4 text-blue-500" />
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="font-semibold text-[var(--text-primary)]">
              Skills to Prioritize Learning
            </p>
            {analysis.recommendations.prioritySkillsToLearn.length === 0 ? (
              <p className="mt-2 text-[var(--text-muted)]">
                No missing priority skills identified.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {analysis.recommendations.prioritySkillsToLearn.map((skill) => (
                  <Badge key={skill} variant="neutral">
                    {skill}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="font-semibold text-[var(--text-primary)]">
              Resume Sections to Improve
            </p>
            {analysis.recommendations.resumeSectionsToImprove.length === 0 ? (
              <p className="mt-2 text-[var(--text-muted)]">
                Core resume sections are populated.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                {analysis.recommendations.resumeSectionsToImprove.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="font-semibold text-[var(--text-primary)]">
              Experience Clarifications
            </p>
            {analysis.recommendations.experienceClarifications.length === 0 ? (
              <p className="mt-2 text-[var(--text-muted)]">
                No specific clarifications flagged.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                {analysis.recommendations.experienceClarifications.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="font-semibold text-[var(--text-primary)]">Suggested Next Steps</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
              {analysis.recommendations.nextSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
