import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, RefreshCw, Server, ShieldAlert, Sparkles, SunMoon, User } from 'lucide-react';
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
import { Input } from '@/components/ui/Input';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { getAIUsageApi } from '@/services/aiService';
import { extractApiErrorMessage } from '@/services/authService';
import { useAuthStore } from '@/stores/useAuthStore';
import { useThemeStore } from '@/stores/useThemeStore';
import type { AIUsageSummary } from '@/types/ai';

export function SettingsPage() {
  const navigate = useNavigate();
  const { theme, setTheme } = useThemeStore();
  const { health, isLoading: healthLoading, error: healthError, refresh } =
    useBackendHealth();

  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const logout = useAuthStore((state) => state.logout);
  const logoutAll = useAuthStore((state) => state.logoutAll);

  const [name, setName] = useState(user?.name ?? '');
  const [headline, setHeadline] = useState(user?.profile?.headline ?? '');
  const [university, setUniversity] = useState(user?.profile?.university ?? '');
  const [degree, setDegree] = useState(user?.profile?.degree ?? '');
  const [graduationYear, setGraduationYear] = useState(
    user?.profile?.graduationYear ? String(user.profile.graduationYear) : '',
  );

  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [aiUsage, setAiUsage] = useState<AIUsageSummary | null>(null);

  useEffect(() => {
    void getAIUsageApi()
      .then((data) => setAiUsage(data))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setHeadline(user.profile?.headline ?? '');
      setUniversity(user.profile?.university ?? '');
      setDegree(user.profile?.degree ?? '');
      setGraduationYear(
        user.profile?.graduationYear ? String(user.profile.graduationYear) : '',
      );
    }
  }, [user]);

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setProfileError('Name must be at least 2 characters long.');
      return;
    }

    const trimmedGradYear = graduationYear.trim();
    let parsedGradYear: number | null = null;
    if (trimmedGradYear.length > 0) {
      const numericYear = Number(trimmedGradYear);
      if (!Number.isInteger(numericYear) || numericYear < 1950 || numericYear > 2050) {
        setProfileError('Graduation year must be a whole number between 1950 and 2050.');
        return;
      }
      parsedGradYear = numericYear;
    }

    try {
      await updateProfile({
        name: trimmedName,
        headline: headline.trim(),
        university: university.trim(),
        degree: degree.trim(),
        graduationYear: parsedGradYear,
      });
      setProfileSuccess('Profile updated successfully.');
    } catch (error) {
      setProfileError(
        extractApiErrorMessage(error, 'Failed to update profile. Please try again.'),
      );
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  async function handleLogoutAll() {
    await logoutAll();
    navigate('/login', { replace: true });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your profile, active sessions, appearance, and backend connectivity.
        </p>
      </div>

      {/* Profile Settings */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Update your academic and career details stored in MongoDB.
            </CardDescription>
          </div>
          <User className="h-4 w-4 text-[var(--text-muted)]" />
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleProfileSubmit(e)} className="space-y-4">
            {profileError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {profileError}
              </div>
            )}
            {profileSuccess && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200/80 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                {profileSuccess}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={authLoading}
              />
              <Input
                label="Email"
                name="email"
                value={user?.email ?? ''}
                disabled
              />
            </div>

            <Input
              label="Headline"
              name="headline"
              placeholder="e.g. Computer Science Junior • Full-Stack Intern Candidate"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              disabled={authLoading}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="University"
                name="university"
                placeholder="e.g. State University"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                disabled={authLoading}
              />
              <Input
                label="Degree"
                name="degree"
                placeholder="e.g. B.S. Computer Science"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                disabled={authLoading}
              />
              <Input
                label="Graduation year"
                name="graduationYear"
                type="number"
                placeholder="2027"
                min={1950}
                max={2050}
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                disabled={authLoading}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" isLoading={authLoading}>
                Save profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Session & Security */}
      <Card>
        <CardHeader>
          <CardTitle>Session &amp; Security</CardTitle>
          <CardDescription>
            Sign out from this browser or revoke all active refresh-token sessions.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleLogout()}
            disabled={authLoading}
            leftIcon={<LogOut className="h-3.5 w-3.5" />}
          >
            Sign out this device
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleLogoutAll()}
            disabled={authLoading}
            leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-rose-500" />}
          >
            Sign out all devices
          </Button>
        </CardContent>
      </Card>

      {/* Theme Preferences */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Theme preference is saved locally in your browser.
            </CardDescription>
          </div>
          <SunMoon className="h-4 w-4 text-[var(--text-muted)]" />
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            variant={theme === 'light' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTheme('light')}
          >
            Light Theme
          </Button>
          <Button
            variant={theme === 'dark' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTheme('dark')}
          >
            Dark Theme
          </Button>
        </CardContent>
      </Card>

      {/* Live Backend Health Status */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Backend Service Status</CardTitle>
            <CardDescription>
              Live check against <code className="text-xs">GET /api/v1/health</code>
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            isLoading={healthLoading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {healthError ? (
            <div className="flex items-center justify-between rounded-lg border border-rose-200/70 bg-rose-50/70 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 shrink-0" />
                <span>{healthError} — start the backend server to verify API health.</span>
              </div>
              <Badge variant="danger">Offline</Badge>
            </div>
          ) : health ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-xs text-[var(--text-muted)]">API Status</p>
                <div className="mt-1.5">
                  <Badge variant="success">{health.status.toUpperCase()}</Badge>
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Database</p>
                <div className="mt-1.5">
                  <Badge variant={health.database.connected ? 'success' : 'warning'}>
                    {health.database.status}
                  </Badge>
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Environment</p>
                <p className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">
                  {health.environment}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Checking backend health...</p>
          )}
        </CardContent>
      </Card>

      {/* AI Usage & Provider Status */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>AI Assistant Usage &amp; Quotas</CardTitle>
            <CardDescription>
              Daily per-user request limits and provider availability
            </CardDescription>
          </div>
          <Sparkles className="h-4 w-4 text-blue-500" />
        </CardHeader>
        <CardContent>
          {!aiUsage ? (
            <p className="text-xs text-[var(--text-muted)]">
              Loading AI usage summary...
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-xs text-[var(--text-muted)]">Provider</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {aiUsage.provider} ({aiUsage.model})
                    </span>
                    <Badge variant={aiUsage.providerAvailable ? 'success' : 'warning'}>
                      {aiUsage.providerAvailable ? 'Configured' : 'Key Missing'}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-xs text-[var(--text-muted)]">Used Today</p>
                  <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    {aiUsage.usedToday} / {aiUsage.dailyLimit} requests
                  </p>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-xs text-[var(--text-muted)]">Remaining Today</p>
                  <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    {aiUsage.remainingToday} requests
                  </p>
                </div>
              </div>

              {!aiUsage.providerAvailable && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  GEMINI_API_KEY is not configured on the backend. Deterministic resume parsing and job matching remain fully available.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
