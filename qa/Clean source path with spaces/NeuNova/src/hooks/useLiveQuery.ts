import { useCallback, useEffect, useRef, useState } from 'react';
import { repo } from '../database/repositories/repository';
import { redact } from '../core/security/redact';
export function useLiveQuery<T>(query: () => Promise<T>, dependencies: unknown[], initial: T) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const fn = useRef(query);
  fn.current = query;
  const key = JSON.stringify(dependencies);
  const refresh = useCallback(async () => {
    try {
      setData(await fn.current());
      setError('');
    } catch (e) {
      setError(redact(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    let sequence = 0;
    const run = async () => {
      const current = ++sequence;
      try {
        const value = await fn.current();
        if (active && current === sequence) {
          setData(value);
          setError('');
        }
      } catch (e) {
        if (active) setError(redact(e));
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void run();
    const unsubscribe = repo.subscribe(() => {
      void run();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [key]);
  return { data, error, loading, refresh };
}
