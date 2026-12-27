import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingState } from '@/components/common/LoadingState';
import { useAuthStore } from '@/stores/useAuthStore';

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

export function PublicOnlyRoute() {
  const isInitializing = useAuthStore((state) => state.isInitializing);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <LoadingState label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    const state = location.state as LocationState | null;
    const targetPath = state?.from?.pathname
      ? `${state.from.pathname}${state.from.search ?? ''}`
      : '/';
    return <Navigate to={targetPath} replace />;
  }

  return <Outlet />;
}
