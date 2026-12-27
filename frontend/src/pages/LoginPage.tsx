import { useState, type FormEvent } from 'react';
import { Compass, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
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
import { useAuthStore } from '@/stores/useAuthStore';

interface LocationState {
  from?: { pathname?: string; search?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  function validate(): boolean {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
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

    try {
      await login({ email: email.trim(), password });
      const state = location.state as LocationState | null;
      const target = state?.from?.pathname
        ? `${state.from.pathname}${state.from.search ?? ''}`
        : '/';
      navigate(target, { replace: true });
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Invalid email or password.'));
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] px-4 py-8">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Compass className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            Career Copilot
          </span>
        </div>
        <ThemeSwitcher />
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 items-center py-8">
        <Card className="w-full">
          <CardHeader className="px-6 pt-6 pb-4">
            <CardTitle className="text-lg">Sign in to your account</CardTitle>
            <CardDescription>
              Access your internship pipeline, resume tools, and career roadmap.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                >
                  {formError}
                </div>
              )}

              <Input
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                leftIcon={<Mail className="h-4 w-4" />}
                disabled={isLoading}
              />

              <div className="relative">
                <Input
                  label="Password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={fieldErrors.password}
                  leftIcon={<Lock className="h-4 w-4" />}
                  className="pr-10"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-[29px] rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                className="w-full"
              >
                Sign in
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-medium text-[var(--accent-text)] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
