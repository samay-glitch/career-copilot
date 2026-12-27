import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  Info,
  TrendingUp,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { MOCK_DASHBOARD_DATA } from '@/features/dashboard/mockDashboardData';
import type { ApplicationStatus, UpcomingDeadline } from '@/types/dashboard';

const STATUS_BADGE_MAP: Record<ApplicationStatus, BadgeVariant> = {
  Applied: 'neutral',
  Screening: 'info',
  Interview: 'default',
  Offer: 'success',
  Rejected: 'danger',
};

const DEADLINE_BADGE_MAP: Record<UpcomingDeadline['category'], BadgeVariant> = {
  Assessment: 'warning',
  Application: 'neutral',
  Interview: 'default',
};

export function DashboardPage() {
  const { metrics, recentApplications, upcomingDeadlines, skillReadiness } =
    MOCK_DASHBOARD_DATA;

  const statCards = [
    {
      label: 'Total Applications',
      value: metrics.totalApplications,
      helper: 'Across target roles',
      icon: Briefcase,
    },
    {
      label: 'Interviews',
      value: metrics.interviews,
      helper: 'Active interview loops',
      icon: CheckCircle2,
    },
    {
      label: 'Pending Applications',
      value: metrics.pendingApplications,
      helper: 'Awaiting recruiter review',
      icon: Clock,
    },
    {
      label: 'Resume Match Score',
      value: `${metrics.resumeMatchScore}%`,
      helper: 'Average across saved roles',
      icon: FileCheck2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Overview
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track your internship pipeline, upcoming deadlines, and role readiness.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
          <Info className="h-3.5 w-3.5 text-blue-500" />
          <span>Preview mode: displaying sample mock data</span>
        </div>
      </div>

      {/* KPI Cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {stat.label}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{stat.helper}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Applications */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Applications</CardTitle>
              <CardDescription>Latest internship and role submissions</CardDescription>
            </div>
            <Badge variant="neutral">Mock Data</Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)]">
                    <th className="px-5 py-3">Company &amp; Role</th>
                    <th className="hidden px-5 py-3 sm:table-cell">Applied</th>
                    <th className="px-5 py-3">Match</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recentApplications.map((app) => (
                    <tr
                      key={app.id}
                      className="transition-colors duration-150 hover:bg-[var(--bg-hover)]/60"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[var(--text-primary)]">{app.company}</p>
                        <p className="text-xs text-[var(--text-secondary)]">{app.role}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)] sm:hidden">
                          {app.appliedDate}
                        </p>
                      </td>
                      <td className="hidden px-5 py-3.5 text-xs text-[var(--text-secondary)] sm:table-cell">
                        {app.appliedDate}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-[var(--text-primary)]">
                        {app.matchScore}%
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Badge variant={STATUS_BADGE_MAP[app.status]}>{app.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Deadlines */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Deadlines</CardTitle>
              <CardDescription>Assessments, interviews, and cutoffs</CardDescription>
            </div>
            <CalendarClock className="h-4 w-4 text-[var(--text-muted)]" />
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
            {upcomingDeadlines.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {item.company} • {item.dueDate}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant={DEADLINE_BADGE_MAP[item.category]}>{item.category}</Badge>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    in {item.daysRemaining}d
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Skill Readiness */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Skill Readiness</CardTitle>
            <CardDescription>
              Estimated alignment across core technical competencies (sample metrics)
            </CardDescription>
          </div>
          <TrendingUp className="h-4 w-4 text-[var(--text-muted)]" />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {skillReadiness.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {item.skill}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {item.readinessPercent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300 dark:bg-blue-500"
                    style={{ width: `${item.readinessPercent}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>{item.category}</span>
                  <span>{item.targetRoleRelevance} relevance</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
