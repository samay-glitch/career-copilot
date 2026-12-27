import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

interface PlaceholderPageProps {
  title: string;
  description: string;
  milestoneLabel: string;
  plannedCapabilities: string[];
  icon?: ReactNode;
}

export function PlaceholderPage({
  title,
  description,
  milestoneLabel,
  plannedCapabilities,
  icon,
}: PlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <Badge variant="neutral">{milestoneLabel}</Badge>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
        </div>
        <Link to="/">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Dashboard
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="flex flex-col items-start gap-5 p-6 sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            {icon ?? <Layers className="h-6 w-6" />}
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Module planned for upcoming milestone
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              This workspace is part of the Career Copilot application shell. Backend endpoints,
              persistence, and AI workflows for this module are not implemented yet.
            </p>
          </div>

          <div className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Planned capabilities
            </p>
            <ul className="mt-3 space-y-2">
              {plannedCapabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-[var(--text-secondary)]"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
