import { useEffect, useState } from 'react';

export function useCatalog<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{
    load: typeof load;
    data?: T;
    failed?: true;
  }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void load().then(
      (data) => {
        if (active) setResult({ load, data });
      },
      () => {
        if (active) setResult({ load, failed: true });
      },
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  return {
    data: result?.load === load ? result.data : undefined,
    failed: result?.load === load && result.failed,
    retry: () => {
      setResult(undefined);
      setAttempt((previous) => previous + 1);
    },
  };
}
