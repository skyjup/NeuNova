import type { Provider } from '../../types/domain';
type Waiting = {
  provider: Provider;
  priority: number;
  limit: number;
  providerLimit: number;
  signal: AbortSignal;
  resolve: (release: () => void) => void;
  reject: (reason: unknown) => void;
  abort: () => void;
};
/** FIFO within priority; narration before maintenance. Bounded, abortable actual requests, not 39 slots. */
export class RequestGate {
  private active = 0;
  private providers = new Map<Provider, number>();
  private queue: Waiting[] = [];
  acquire(
    provider: Provider,
    signal: AbortSignal,
    limit = 2,
    providerLimit = 1,
    priority = 0,
  ): Promise<() => void> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const request: Waiting = {
        provider,
        priority,
        limit,
        providerLimit,
        signal,
        resolve,
        reject,
        abort: () => {
          this.queue = this.queue.filter((v) => v !== request);
          reject(signal.reason);
        },
      };
      signal.addEventListener('abort', request.abort, { once: true });
      this.queue.push(request);
      this.queue.sort((a, b) => a.priority - b.priority);
      this.drain();
    });
  }
  private drain() {
    for (const request of [...this.queue]) {
      if (request.signal.aborted) {
        request.abort();
        continue;
      }
      if (
        this.active >= request.limit ||
        (this.providers.get(request.provider) ?? 0) >= request.providerLimit
      )
        continue;
      this.queue = this.queue.filter((v) => v !== request);
      request.signal.removeEventListener('abort', request.abort);
      this.active++;
      this.providers.set(request.provider, (this.providers.get(request.provider) ?? 0) + 1);
      let released = false;
      request.resolve(() => {
        if (released) return;
        released = true;
        this.active--;
        this.providers.set(request.provider, (this.providers.get(request.provider) ?? 1) - 1);
        this.drain();
      });
    }
  }
  get pending() {
    return this.queue.length;
  }
}
export const requestGate = new RequestGate();
