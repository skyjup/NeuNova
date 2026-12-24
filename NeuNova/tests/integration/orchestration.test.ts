import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import { repo, putOp } from '../../src/database/repositories/repository';
import { TABLES, ProfileSchema, schemas, stamp, type Session, type Settings } from '../../src/types/domain';
import { defaultNodes, defaultSettings } from '../../src/types/defaults';
import { createSession } from '../../src/sessions/service';
import { vault } from '../../src/core/security/vault';
import { executeTask } from '../../src/ai/orchestrator/executor';
import { scheduleMaintenance, drainQueue, cancelJob } from '../../src/ai/orchestrator/queue';
import { RequestGate } from '../../src/ai/orchestrator/gate';
import { sendMessage, cancelGeneration } from '../../src/ai/orchestrator/chat';
import { ProviderError, type AIRequest, type AIResult } from '../../src/ai/providers/types';
import { BUILTIN_STORIES } from '../../src/app/seed';
const mock = vi.hoisted(() => ({ generate: vi.fn<(request: AIRequest) => Promise<AIResult>>() }));
vi.mock('../../src/ai/providers/adapters', () => ({ generate: mock.generate }));
const result = (text = 'The lantern flickers.'): AIResult => ({
  text,
  usage: { input: 40, output: 8, total: 48, cached: 0, estimated: false, costType: 'unknown' },
});
let settings: Settings, session: Session;
beforeEach(async () => {
  for (const table of TABLES)
    await repo.driver.commit(
      (await repo.driver.list(table)).map((r) => ({ type: 'delete', table, id: r.id })),
    );
  vault.lock();
  mock.generate.mockReset();
  mock.generate.mockImplementation(async (request) => {
    request.onChunk?.('The lantern flickers.');
    return result();
  });
  settings = defaultSettings();
  settings.consent = true;
  settings.engine.retries = 0;
  settings.engine.backgroundJobs = false;
  await repo.transaction([
    putOp('app_settings', settings),
    ...defaultNodes(settings).map((n) => putOp('node_configs', n)),
  ]);
  session = await createSession('Integration', ProfileSchema.parse({ name: 'Tester' }), BUILTIN_STORIES[0]);
  for (const provider of ['gemini', 'openrouter', 'groq'] as const)
    await vault.set(provider, 'test-only-fixture-credential', session.id);
});
afterEach(() => vault.lock());
const execute = (signal = new AbortController().signal) =>
  executeTask({
    session,
    settings,
    provider: 'gemini',
    task: 'narration',
    system: 'test rules',
    messages: [{ role: 'user', content: '-' }],
    signal,
  });

test('39 configuration slots produce one needed request and truthful usage', async () => {
  await execute();
  expect(mock.generate).toHaveBeenCalledTimes(1);
  expect((await repo.forSession('token_usage', session.id))[0]).toMatchObject({
    input: 40,
    output: 8,
    total: 48,
    estimated: false,
    costType: 'unknown',
  });
  expect((await repo.get('node_configs', 'T1-01'))?.status).toBe('READY');
});
test('404 uses configured fallback and returns actual model metadata', async () => {
  mock.generate.mockRejectedValueOnce(new ProviderError('unavailable', 404));
  const answer = await execute();
  expect(answer.model).toBe('gemini-3.1-flash-lite');
  expect(mock.generate).toHaveBeenCalledTimes(2);
  expect(await repo.forSession('request_logs', session.id)).toHaveLength(2);
});
test('authentication failure never retries and known secrets are redacted', async () => {
  mock.generate.mockRejectedValue(new ProviderError('Unauthorized test-only-fixture-credential', 401));
  await expect(execute()).rejects.toThrow('Unauthorized');
  expect(mock.generate).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(await repo.forSession('request_logs', session.id))).not.toContain(
    'test-only-fixture-credential',
  );
  expect((await repo.get('node_configs', 'T1-01'))?.status).toBe('ERROR');
});
test('rate-limit retry is bounded then recovers with real attempt logs', async () => {
  settings.engine.retries = 1;
  mock.generate.mockRejectedValueOnce(new ProviderError('rate limited', 429, true));
  await execute();
  expect(mock.generate).toHaveBeenCalledTimes(2);
  expect((await repo.forSession('request_logs', session.id)).map((l) => l.status).sort()).toEqual([
    'error',
    'success',
  ]);
});
test('never retries after streamed content', async () => {
  mock.generate.mockImplementation(async (request) => {
    request.onChunk?.('partial');
    throw new ProviderError('connection lost', 503, true);
  });
  settings.engine.retries = 3;
  await expect(
    executeTask({
      session,
      settings,
      provider: 'gemini',
      task: 'narration',
      system: 's',
      messages: [{ role: 'user', content: '-' }],
      signal: new AbortController().signal,
      onChunk: () => undefined,
    }),
  ).rejects.toThrow();
  expect(mock.generate).toHaveBeenCalledTimes(1);
});
test('disabled provider, revoked consent and missing key make zero calls', async () => {
  settings.consent = false;
  await expect(execute()).rejects.toThrow('Izinkan');
  settings.consent = true;
  settings.providers.gemini.enabled = false;
  await expect(execute()).rejects.toThrow('dinonaktifkan');
  settings.providers.gemini.enabled = true;
  await vault.set('gemini', '', session.id);
  await expect(execute()).rejects.toThrow('Kunci API');
  expect(mock.generate).not.toHaveBeenCalled();
});
test('gate obeys global and provider concurrency and cancels queued work', async () => {
  const gate = new RequestGate(),
    controller = new AbortController();
  const a = await gate.acquire('gemini', new AbortController().signal, 2, 1);
  let acquired = false;
  const b = gate.acquire('gemini', controller.signal, 2, 1).then((release) => {
    acquired = true;
    release();
  });
  const cancelled = expect(b).rejects.toThrow('cancel');
  const c = await gate.acquire('groq', new AbortController().signal, 2, 1);
  expect(acquired).toBe(false);
  expect(gate.pending).toBe(1);
  controller.abort(new Error('cancel'));
  await cancelled;
  c();
  a();
  expect(gate.pending).toBe(0);
});
test('double send race creates one user/assistant pair; cancellation preserves partial without completing a round', async () => {
  mock.generate.mockImplementation(
    (request) =>
      new Promise((_resolve, reject) => {
        request.onChunk?.('Saved partial');
        request.signal.addEventListener('abort', () => reject(request.signal.reason), { once: true });
      }),
  );
  const first = sendMessage(session.id, 'Hello', settings);
  await expect(sendMessage(session.id, 'Hello twice', settings)).rejects.toThrow('Tunggu');
  await vi.waitFor(() => expect(mock.generate).toHaveBeenCalledTimes(1));
  cancelGeneration(session.id);
  await first;
  const messages = await repo.forSession('messages', session.id);
  expect(messages.filter((m) => m.role === 'user')).toHaveLength(1);
  expect(messages.find((m) => m.replyTo)?.status).toBe('cancelled');
  expect(messages.find((m) => m.replyTo)?.content).toBe('Saved partial');
  expect((await repo.get('sessions', session.id))?.completedRounds).toBe(0);
});
test('completion increments exactly once and stores fallback model, keeping independently edited draft', async () => {
  mock.generate
    .mockRejectedValueOnce(new ProviderError('missing', 404))
    .mockImplementationOnce(async (request) => {
      const current = (await repo.get('sessions', session.id))!;
      await repo.put('sessions', { ...current, draft: 'Next idea' });
      request.onChunk?.('Completed');
      return result('Completed');
    });
  await sendMessage(session.id, 'Hello', settings);
  const stored = (await repo.get('sessions', session.id))!;
  expect(stored.completedRounds).toBe(1);
  expect(stored.draft).toBe('Next idea');
  expect((await repo.forSession('messages', session.id)).find((m) => m.replyTo)?.model).toBe(
    'gemini-3.1-flash-lite',
  );
});
async function completeTenRounds() {
  const messages = Array.from({ length: 20 }, (_, index) =>
    schemas.messages.parse({
      ...stamp(),
      sessionId: session.id,
      createdAt: new Date(1700000000000 + index * 1000).toISOString(),
      content: `${index % 2 ? 'Lyra replied' : 'Lyra heard the bell'}`,
      role: index % 2 ? 'assistant' : 'user',
      status: 'complete',
    }),
  );
  for (let index = 1; index < messages.length; index += 2) messages[index].replyTo = messages[index - 1].id;
  session = { ...session, completedRounds: 10 };
  settings.engine.backgroundJobs = true;
  await repo.transaction([
    ...messages.map((m) => putOp('messages', m)),
    putOp('sessions', session),
    putOp('app_settings', settings),
  ]);
  return messages;
}
test('same-round maintenance is deduplicated, T2 before T3, caps are not filled with invented data', async () => {
  await completeTenRounds();
  mock.generate.mockResolvedValue(result('{"changes":[]}'));
  await Promise.all([scheduleMaintenance(session, settings), scheduleMaintenance(session, settings)]);
  await vi.waitFor(async () =>
    expect(
      (await repo.forSession('task_queue', session.id)).filter((j) => j.status === 'complete'),
    ).toHaveLength(2),
  );
  expect(mock.generate.mock.calls.map(([request]) => request.provider)).toEqual(['openrouter', 'groq']);
  expect(await repo.forSession('long_memories', session.id)).toHaveLength(0);
  expect(await repo.forSession('short_memories', session.id)).toHaveLength(0);
});
test('selective T1 route makes no maintenance requests', async () => {
  await completeTenRounds();
  settings.engine.routing = 't1';
  await repo.put('app_settings', settings);
  await scheduleMaintenance(session, settings);
  await drainQueue(settings);
  expect(await repo.forSession('task_queue', session.id)).toHaveLength(0);
  expect(mock.generate).not.toHaveBeenCalled();
});
test('malformed maintenance JSON preserves valid memory and records failed job', async () => {
  await completeTenRounds();
  settings.engine.routing = 't1-t2';
  await repo.put('app_settings', settings);
  const m = schemas.long_memories.parse({
    ...stamp(),
    sessionId: session.id,
    layer: 'long',
    content: 'Existing valid fact',
    confidence: 1,
    sourceType: 'confirmed',
  });
  await repo.put('long_memories', m);
  mock.generate.mockResolvedValue(result('Not valid JSON'));
  await scheduleMaintenance(session, settings);
  await vi.waitFor(async () =>
    expect((await repo.forSession('task_queue', session.id))[0]?.status).toBe('failed'),
  );
  expect((await repo.get('long_memories', m.id, session.id))?.content).toBe('Existing valid fact');
});
test('stale continuity result is rejected; cancelled pending job is never executed', async () => {
  await completeTenRounds();
  settings.engine.routing = 't1-t2';
  await repo.put('app_settings', settings);
  mock.generate.mockImplementation(async () => {
    await repo.put('sessions', { ...session, continuityEpoch: 1 });
    return result('{"changes":[]}');
  });
  await scheduleMaintenance(session, settings);
  await vi.waitFor(async () =>
    expect((await repo.forSession('task_queue', session.id))[0]?.status).toBe('cancelled'),
  );
  const job = schemas.task_queue.parse({
    ...stamp(),
    sessionId: session.id,
    provider: 'groq',
    task: 'short-memory',
    status: 'pending',
    round: 2,
    sourceMessageIds: [],
  });
  await repo.put('task_queue', job);
  await cancelJob(job);
  await drainQueue(settings);
  expect((await repo.get('task_queue', job.id, session.id))?.status).toBe('cancelled');
});
test('T3 grounded signals evolve NPC emotion, trait and relationship only with named evidence', async () => {
  const messages = await completeTenRounds();
  settings.engine.routing = 't1-t3';
  await repo.put('app_settings', settings);
  const [npc] = await repo.forSession('npc_states', session.id);
  const character = (await repo.forSession('characters', session.id)).find((c) => c.id === npc.characterId)!;
  const source = messages[18];
  await repo.put('messages', { ...source, content: `${character.name} responds calmly to the bell.` });
  mock.generate.mockResolvedValue(
    result(
      JSON.stringify({
        changes: [],
        signals: [
          {
            characterId: character.id,
            sourceMessageId: source.id,
            emotion: 'calm',
            trait: 'patience',
            traitDelta: 0.05,
            trustDelta: 2,
            affinityDelta: 0,
          },
        ],
      }),
    ),
  );
  await scheduleMaintenance(session, settings);
  await vi.waitFor(async () =>
    expect((await repo.forSession('task_queue', session.id))[0]?.status).toBe('complete'),
  );
  const after = (await repo.get('npc_states', npc.id, session.id))!;
  expect(after.emotion).toBe('calm');
  expect(after.traits.patience).toBe(0.05);
  expect(after.knownFacts).toEqual(npc.knownFacts);
  expect((await repo.forSession('relationships', session.id))[0].trust).toBe(2);
});

test('session concurrency overrides cannot raise the global ceiling', async () => {
  settings.engine.concurrency = 1;
  settings.engine.providerConcurrency = 1;
  session.engineOverrides = { concurrency: 4, providerConcurrency: 2 };
  let active = 0,
    peak = 0;
  mock.generate.mockImplementation(async () => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 20));
    active--;
    return result();
  });
  await Promise.all([execute(), execute()]);
  expect(peak).toBe(1);
  expect(mock.generate).toHaveBeenCalledTimes(2);
});

test('bulk stage keys are actually used per provider and rotate between requests with stage telemetry', async () => {
  const { applyStageKeys } = await import('../../src/ai/configuration/stage-import');
  for (const p of ['gemini', 'openrouter', 'groq'] as const) await vault.set(p, '', session.id);
  await applyStageKeys(
    JSON.stringify({
      neuron_stages: [1, 14, 15].map((stage) => ({
        stage,
        gemini: `stage-fixture-gemini-${stage}`,
        openrouter: `stage-fixture-openrouter-${stage}`,
        groq: `stage-fixture-groq-${stage}`,
      })),
    }),
  );
  await execute();
  await execute();
  await execute();
  expect(mock.generate.mock.calls.map(([r]) => r.key)).toEqual([
    'stage-fixture-gemini-1',
    'stage-fixture-gemini-14',
    'stage-fixture-gemini-15',
  ]);
  for (const provider of ['openrouter', 'groq'] as const) {
    await executeTask({
      session,
      settings,
      provider,
      task: provider === 'openrouter' ? 'long-memory' : 'short-memory',
      system: 'fixture rules',
      messages: [{ role: 'user', content: 'fixture input' }],
      signal: new AbortController().signal,
    });
    expect(mock.generate.mock.calls.at(-1)?.[0].key).toBe(`stage-fixture-${provider}-1`);
  }
  const usage = await repo.forSession('token_usage', session.id);
  expect(
    usage
      .filter((u) => u.provider === 'gemini')
      .map((u) => u.stage)
      .sort((a, b) => a! - b!),
  ).toEqual([1, 14, 15]);
  expect(JSON.stringify(await repo.forSession('request_logs', session.id))).not.toContain('stage-fixture-');
});
test('retry on rate limits stays on the same stage and never cycles through credentials', async () => {
  const { applyStageKeys } = await import('../../src/ai/configuration/stage-import');
  await vault.set('gemini', '', session.id);
  await applyStageKeys(
    JSON.stringify({
      neuron_stages: [
        { stage: 14, gemini: 'retry-stage-fourteen' },
        { stage: 15, gemini: 'retry-stage-fifteen' },
      ],
    }),
  );
  settings.engine.retries = 1;
  mock.generate.mockRejectedValueOnce(new ProviderError('rate limited fixture', 429, true));
  await execute();
  expect(mock.generate.mock.calls.map(([r]) => r.key)).toEqual([
    'retry-stage-fourteen',
    'retry-stage-fourteen',
  ]);
});
