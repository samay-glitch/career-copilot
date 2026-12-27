import { useCallback, useEffect, useState } from 'react';
import { fetchBackendHealth, type BackendHealthData } from '@/services/healthService';

interface UseBackendHealthResult {
  health: BackendHealthData | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useBackendHealth(): UseBackendHealthResult {
  const [health, setHealth] = useState<BackendHealthData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchBackendHealth();
      setHealth(data);
    } catch {
      setHealth(null);
      setError('Backend unreachable');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return {
    health,
    isLoading,
    error,
    refresh: () => {
      void loadHealth();
    },
  };
}
