import { useCallback, useState } from 'react';
import { errorKindFromApi, type ErrorKind } from '@/components/common/ErrorState';

/**
 * Standard list-page error handling: classify a thrown API error,
 * expose it to DataTable/ErrorState, and provide a retry that bumps
 * `reloadKey` (add it to the fetch useEffect deps).
 */
export function useTableError() {
  const [error, setError] = useState<ErrorKind | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const fail = useCallback((err: unknown) => setError(errorKindFromApi(err)), []);
  const clear = useCallback(() => setError(null), []);
  const retry = useCallback(() => {
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  return { error, fail, clear, retry, reloadKey };
}
