import { createHash } from 'node:crypto';
import { root } from './environment.mjs';
export const projectId = createHash('sha256').update(root.toLowerCase()).digest('hex').slice(0, 16);
export async function inspectServer(url) {
  try {
    const response = await fetch(`${url}/__neunova_health`, { signal: AbortSignal.timeout(1200) });
    if (!response.ok) return { state: 'other' };
    const value = await response.json().catch(() => null);
    if (!value || typeof value !== 'object') return { state: 'other' };
    return value.app === 'NeuNova' && value.project === projectId
      ? { state: 'ready', value }
      : { state: 'other' };
  } catch (error) {
    return { state: error?.cause?.code === 'ECONNREFUSED' ? 'closed' : 'unknown' };
  }
}
