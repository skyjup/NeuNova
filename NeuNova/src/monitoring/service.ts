import { repo } from '../database/repositories/repository';
import { now, stamp, type Provider } from '../types/domain';
import { vault } from '../core/security/vault';
import { redact } from '../core/security/redact';
import { listModels, generate } from '../ai/providers/adapters';
export async function testProvider(provider: Provider, model?: string, sessionId?: string, stage = 1) {
  const key = await vault.getStage(provider, stage, sessionId);
  if (!key) throw new Error(`Tambahkan atau buka kunci API ${provider} pada T${stage} terlebih dahulu.`);
  const started = performance.now();
  const signal = AbortSignal.timeout(30000);
  try {
    const models = await listModels(provider, key, signal);
    if (model && !models.includes(model))
      throw new Error(
        `Model "${model}" tidak tercantum pada API akun ini. Pilih model yang tersedia atau ganti ID.`,
      );
    // A tiny explicit diagnostic call, not a fabricated success. Usage returned by provider stays visible in the result.
    const sample = model
      ? await generate({
          provider,
          model,
          key,
          signal,
          system: 'This is a connection diagnostic. Reply only OK.',
          messages: [{ role: 'user', content: 'Reply OK' }],
          outputBudget: 64,
        })
      : undefined;
    await repo.put('api_providers', {
      ...stamp(),
      id: `provider-${provider}`,
      provider,
      stage,
      scope: sessionId ?? 'global',
      status: 'ready',
      modelIds: models,
      testedAt: now(),
      latency: Math.round(performance.now() - started),
    });
    return { models, sample, stage, latency: Math.round(performance.now() - started) };
  } catch (e) {
    await repo.put('api_providers', {
      ...stamp(),
      id: `provider-${provider}`,
      provider,
      stage,
      scope: sessionId ?? 'global',
      status: 'error',
      modelIds: [],
      testedAt: now(),
      error: redact(e),
      latency: Math.round(performance.now() - started),
    });
    throw e;
  }
}
