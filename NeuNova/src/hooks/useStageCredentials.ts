import { useEffect, useState } from 'react';
import { vault } from '../core/security/vault';
import { PROVIDERS } from '../types/defaults';
import type { Provider } from '../types/domain';
export function useStageCredentials() {
  const [available, setAvailable] = useState<Record<Provider, number[]>>({
    gemini: [],
    openrouter: [],
    groq: [],
  });
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true,
      sequence = 0;
    const refresh = async () => {
      const current = ++sequence;
      try {
        const pairs = await Promise.all(
          PROVIDERS.map(async (p) => [p, await vault.stageNumbers(p)] as const),
        );
        if (alive && current === sequence) {
          setAvailable(Object.fromEntries(pairs) as Record<Provider, number[]>);
          setError('');
          setTick((n) => n + 1);
        }
      } catch {
        if (alive && current === sequence)
          setError('Status kredensial belum dapat dibaca. Coba buka vault atau muat ulang.');
      }
    };
    const changed = () => {
      void refresh();
    };
    changed();
    window.addEventListener('neunova:vault-change', changed);
    return () => {
      alive = false;
      window.removeEventListener('neunova:vault-change', changed);
    };
  }, []);
  return { available, error, tick };
}
