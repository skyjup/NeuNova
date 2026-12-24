import { requestGate } from './gate';
import { eligibleStageNodes, selectStageNode } from './stages';
import { repo, putOp } from '../../database/repositories/repository';
import { now, stamp, uid, type Provider, type Session, type Settings } from '../../types/domain';
import { vault } from '../../core/security/vault';
import { redact } from '../../core/security/redact';
import { generate } from '../providers/adapters';
import { ProviderError, type AIResult, type PromptMessage } from '../providers/types';
interface ExecuteTask {
  session: Session;
  settings: Settings;
  provider: Provider;
  task: string;
  system: string;
  messages: PromptMessage[];
  signal: AbortSignal;
  onChunk?: (chunk: string) => void;
  beforeRequest?: () => Promise<void>;
}
function abortableDelay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
  });
}
export interface TaskResult extends AIResult {
  provider: Provider;
  model: string;
}
export async function executeTask(input: ExecuteTask): Promise<TaskResult> {
  const engine = input.settings.engine;
  const release = await requestGate.acquire(
    input.provider,
    input.signal,
    Math.min(engine.concurrency, input.session.engineOverrides?.concurrency ?? engine.concurrency),
    Math.min(
      engine.providerConcurrency,
      input.session.engineOverrides?.providerConcurrency ?? engine.providerConcurrency,
    ),
    input.task === 'narration' ? 0 : 1,
  );
  try {
    return await executeAdmitted(input);
  } finally {
    release();
  }
}
async function executeAdmitted(input: ExecuteTask): Promise<TaskResult> {
  const { session, settings, provider, task, signal } = input;
  const providerConfig = session.aiOverrides?.[provider] ?? settings.providers[provider];
  if (!providerConfig.enabled) throw new Error(`${provider} dinonaktifkan.`);
  if (!settings.consent)
    throw new Error('Izinkan pengiriman konteks ke provider di Pengaturan → Provider AI terlebih dahulu.');
  const nodes = await eligibleStageNodes(provider, task, session.id);
  const node = selectStageNode(nodes, `${session.id}:${provider}:${task}`);
  if (!node)
    throw new Error(
      `Kunci API ${provider} belum tersedia pada stage aktif untuk ${task}. Impor JSON atau buka vault di Pengaturan → Provider AI.`,
    );
  const key = await vault.getStage(provider, node.slot, session.id);
  if (!key)
    throw new Error(`Kunci API ${provider} T${node.slot} tidak tersedia. Buka vault atau isi stage ini.`);
  const overrideModel = session.aiOverrides?.[provider]?.model;
  const primary = overrideModel || node.model || providerConfig.model;
  const models = [primary, ...providerConfig.fallbackModels.filter((m) => m !== primary)];
  const engine = { ...settings.engine, ...session.engineOverrides };
  let lastError: unknown;
  let streamed = false;
  const status = async (value: typeof node.status) => {
    const latest = await repo.get('node_configs', node.id);
    if (latest)
      await repo.put('node_configs', {
        ...latest,
        status: latest.enabled ? value : 'DISABLED',
        updatedAt: now(),
      });
  };
  await status('WORKING');
  try {
    for (let modelIndex = 0; modelIndex < models.length; modelIndex++) {
      const model = models[modelIndex];
      for (let attempt = 0; attempt <= Math.min(node.retries, engine.retries); attempt++) {
        signal.throwIfAborted();
        await input.beforeRequest?.();
        signal.throwIfAborted();
        const requestId = uid();
        const began = performance.now();
        const controller = new AbortController();
        const abort = () => controller.abort(signal.reason);
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) controller.abort(signal.reason);
        const timeout = setTimeout(
          () => controller.abort(new DOMException('Batas waktu provider tercapai.', 'TimeoutError')),
          Math.min(node.timeoutMs, engine.timeoutMs),
        );
        try {
          const result = await generate({
            provider,
            model,
            key,
            system: input.system,
            messages: input.messages,
            signal: controller.signal,
            outputBudget: Math.min(node.tokenBudget, engine.outputBudget * (task === 'narration' ? 1 : 2)),
            onChunk: input.onChunk
              ? (text) => {
                  streamed = true;
                  input.onChunk?.(text);
                }
              : undefined,
          });
          const durationMs = Math.round(performance.now() - began);
          const usage = { ...result.usage };
          if (
            usage.cost === undefined &&
            providerConfig.inputPrice !== undefined &&
            providerConfig.outputPrice !== undefined
          ) {
            usage.cost =
              (usage.input * providerConfig.inputPrice + usage.output * providerConfig.outputPrice) /
              1_000_000;
            usage.costType = 'estimated';
          }
          await repo.transaction([
            putOp('token_usage', {
              ...stamp(),
              sessionId: session.id,
              provider,
              stage: node.slot,
              model,
              task,
              ...usage,
              requestId,
              durationMs,
            }),
            putOp('request_logs', {
              ...stamp(),
              id: requestId,
              sessionId: session.id,
              provider,
              stage: node.slot,
              model,
              task,
              status: 'success',
              durationMs,
              attempt,
              nodeId: node.id,
            }),
          ]);
          await pruneTelemetry(engine.usageRetention);
          return { ...result, usage, provider, model };
        } catch (e) {
          lastError = e;
          const cancelled = signal.aborted;
          await repo.put('request_logs', {
            ...stamp(),
            id: requestId,
            sessionId: session.id,
            provider,
            stage: node.slot,
            model,
            task,
            status: cancelled ? 'cancelled' : 'error',
            error: redact(e),
            durationMs: Math.round(performance.now() - began),
            attempt,
            nodeId: node.id,
          });
          if (cancelled || streamed) throw e;
          if (e instanceof ProviderError && (e.status === 401 || e.status === 403 || e.status === 400))
            throw e;
          if (e instanceof ProviderError && e.status === 404) break;
          const retryable =
            e instanceof ProviderError ? e.retryable : e instanceof DOMException && e.name === 'TimeoutError';
          if (!retryable || attempt === Math.min(node.retries, engine.retries)) break;
          await status(e instanceof ProviderError && e.status === 429 ? 'LIMIT' : 'PENDING');
          await abortableDelay(Math.min(8000, 700 * 2 ** attempt + Math.random() * 300), signal);
        } finally {
          clearTimeout(timeout);
          signal.removeEventListener('abort', abort);
        }
      }
    }
    throw lastError ?? new Error('Tidak ada model yang berhasil memproses permintaan.');
  } catch (e) {
    await status(
      signal.aborted ? 'READY' : e instanceof ProviderError && e.status === 429 ? 'LIMIT' : 'ERROR',
    );
    throw e;
  } finally {
    const current = await repo.get('node_configs', node.id);
    if (current && ['WORKING', 'PENDING'].includes(current.status))
      await repo.put('node_configs', {
        ...current,
        status: current.enabled ? 'READY' : 'DISABLED',
        updatedAt: now(),
      });
  }
}
export async function pruneTelemetry(retention: number) {
  const sessions = await repo.all('sessions');
  for (const table of ['token_usage', 'request_logs'] as const) {
    const records = (await Promise.all(sessions.map((s) => repo.forSession(table, s.id))))
      .flat()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    await repo.transaction(records.slice(retention).map((r) => ({ type: 'delete', table, id: r.id })));
  }
}
