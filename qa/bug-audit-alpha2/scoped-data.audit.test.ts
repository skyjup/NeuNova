import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import { repo, putOp } from '../../NeuNova/src/database/repositories/repository';
import { TABLES, ProfileSchema, schemas, stamp, type Session, type Settings } from '../../NeuNova/src/types/domain';
import { defaultSettings, defaultNodes } from '../../NeuNova/src/types/defaults';
import { createSession, deleteSession } from '../../NeuNova/src/sessions/service';
import { saveLore, removeLore } from '../../NeuNova/src/lore/engine';
import { applyProposals, editMemory, expireShortMemories, restoreMemory } from '../../NeuNova/src/memory/engine';
import { buildContext } from '../../NeuNova/src/ai/context/builder';
import { vault } from '../../NeuNova/src/core/security/vault';
import { regenerate } from '../../NeuNova/src/ai/orchestrator/chat';
import { drainQueue } from '../../NeuNova/src/ai/orchestrator/queue';
import type { AIRequest, AIResult } from '../../NeuNova/src/ai/providers/types';

// Audit-only tests outside the application. All provider calls are intercepted.
// BUG tests assert the intended safe behavior and are EXPECTED TO FAIL on alpha.2.
const mock = vi.hoisted(() => ({ generate: vi.fn<(request: AIRequest) => Promise<AIResult>>() }));
vi.mock('../../NeuNova/src/ai/providers/adapters', () => ({ generate: mock.generate }));
let a: Session, b: Session, settings: Settings;
beforeEach(async () => {
  for (const table of TABLES) await repo.driver.commit((await repo.driver.list(table)).map(r => ({ type: 'delete', table, id: r.id })));
  vault.lock();
  mock.generate.mockReset();
  mock.generate.mockResolvedValue({ text: '{"changes":[]}', usage: { input: 10, output: 4, total: 14, cached: 0, estimated: false, costType: 'unknown' } });
  settings = defaultSettings();
  settings.consent = true;
  settings.engine.backgroundJobs = false;
  settings.engine.retries = 0;
  await repo.transaction([putOp('app_settings', settings), ...defaultNodes(settings).map(n => putOp('node_configs', n))]);
  a = await createSession('Audit A', ProfileSchema.parse({ name: 'Local tester A' }));
  b = await createSession('Audit B', ProfileSchema.parse({ name: 'Local tester B' }));
});
afterEach(() => vault.lock());
async function pair(session: Session) {
  const user = schemas.messages.parse({ ...stamp(), sessionId: session.id, role: 'user', content: 'The harbor beacon is blue.', status: 'complete', createdAt: '2025-01-01T00:00:00.000Z' });
  const assistant = schemas.messages.parse({ ...stamp(), sessionId: session.id, role: 'assistant', content: 'The keeper checks the blue beacon.', replyTo: user.id, status: 'complete', createdAt: '2025-01-01T00:00:01.000Z' });
  await repo.transaction([putOp('messages', user), putOp('messages', assistant)]);
  return { user, assistant };
}
const memory = (session: Session, layer: 'long' | 'short', content: string, extra = {}) => schemas.long_memories.parse({ ...stamp(), sessionId: session.id, layer, content, confidence: 1, sourceType: 'confirmed', ...extra });
const lore = (session: Session, content: string) => schemas.lore_entries.parse({ ...stamp(), sessionId: session.id, title: 'Local harbor lore', category: 'World', content, mandatory: true });
const proposal = (content: string, sourceId: string, extra = {}) => ({ action: 'add', content, confidence: 0.95, sourceType: 'observation', sourceMessageIds: [sourceId], reason: 'An observed scene detail.', ...extra });

test('CONTROL: narrator A includes only A lore, long and short memory, never B markers', async () => {
  for (const s of [a, b]) {
    const marker = s.id === a.id ? 'ONLY_A' : 'ONLY_B';
    await saveLore(lore(s, marker + '_LORE'));
    await editMemory(memory(s, 'long', marker + '_LONG'), 'audit');
    await editMemory(memory(s, 'short', marker + '_SHORT'), 'audit');
  }
  const context = await buildContext(a, 'harbor', settings.engine);
  const json = JSON.stringify(context);
  expect(json).toContain('ONLY_A_LORE');
  expect(json).toContain('ONLY_A_LONG');
  expect(json).toContain('ONLY_A_SHORT');
  expect(json).not.toContain('ONLY_B');
  expect(mock.generate).not.toHaveBeenCalled();
});
test('CONTROL: a memory update citing another conversation ID is rejected for long and short layers', async () => {
  const { user } = await pair(a);
  for (const layer of ['long', 'short'] as const) {
    const foreign = memory(b, layer, 'B private marker');
    await editMemory(foreign, 'audit');
    const result = await applyProposals(a.id, layer, { changes: [proposal('A attempted overwrite', user.id, { action: 'update', memoryId: foreign.id })] }, new Set([user.id]), 5);
    expect(result.applied).toBe(0);
    expect((await repo.get(layer === 'long' ? 'long_memories' : 'short_memories', foreign.id, b.id))?.content).toBe('B private marker');
  }
});
test('CONTROL: deleting A leaves B lore and both memory layers unchanged', async () => {
  for (const s of [a,b]) {
    await saveLore(lore(s, 'private local lore'));
    await editMemory(memory(s,'long','local long fact'),'audit');
    await editMemory(memory(s,'short','local short fact'),'audit');
  }
  const before = JSON.stringify(await Promise.all(['lore_entries','long_memories','short_memories'].map(t => repo.forSession(t as any,b.id))));
  await deleteSession(a.id);
  const after = JSON.stringify(await Promise.all(['lore_entries','long_memories','short_memories'].map(t => repo.forSession(t as any,b.id))));
  expect(after).toBe(before);
});

test.each(['long','short'] as const)('BUG-01: protected %s memory must not be overwritten through action=add plus an existing memoryId', async layer => {
  const { user } = await pair(a);
  const protectedMemory = memory(a, layer, 'Protected original fact', { protected: true });
  await editMemory(protectedMemory, 'audit');
  const result = await applyProposals(a.id, layer, { changes: [proposal('UNAPPROVED replacement', user.id, { action: 'add', memoryId: protectedMemory.id })] }, new Set([user.id]), 5);
  const stored = await repo.get(layer === 'long' ? 'long_memories' : 'short_memories', protectedMemory.id, a.id);
  expect({ applied: result.applied, content: stored?.content, protected: stored?.protected }).toEqual({ applied: 0, content: 'Protected original fact', protected: true });
});

test.each(['missing-key','consent-revoked'] as const)('BUG-02: failed regeneration (%s) must preserve the original response and derived memory', async failure => {
  const { user, assistant } = await pair(a);
  const m = memory(a, 'long', 'Known fact from the original response', { sourceMessageIds: [assistant.id] });
  await editMemory(m, 'audit');
  await repo.put('sessions', { ...a, completedRounds: 1 });
  if (failure === 'consent-revoked') {
    await vault.set('gemini','audit-only-fixture-not-a-real-key', a.id);
    settings.consent = false;
  }
  await expect(regenerate(assistant, settings)).rejects.toThrow();
  expect(mock.generate).not.toHaveBeenCalled();
  const stored = await repo.get('messages', assistant.id, a.id);
  const storedMemory = await repo.get('long_memories', m.id, a.id);
  const session = await repo.get('sessions', a.id);
  expect({ response: stored?.content, memoryStatus: storedMemory?.status, completedRounds: session?.completedRounds }).toEqual({ response: assistant.content, memoryStatus: 'active', completedRounds: 1 });
  expect(await repo.get('messages', user.id, a.id)).toBeDefined();
});

test('BUG-03: a pending job must not call AI after per-session background maintenance is switched off', async () => {
  const { user, assistant } = await pair(a);
  settings.engine.backgroundJobs = true;
  await repo.put('app_settings', settings);
  await repo.put('sessions', { ...a, engineOverrides: { backgroundJobs: false } });
  await vault.set('groq','audit-only-fixture-not-a-real-key', a.id);
  const job = schemas.task_queue.parse({ ...stamp(), sessionId: a.id, task: 'short-memory', provider: 'groq', status: 'pending', round: 2, epoch: a.continuityEpoch, attempts: 0, sourceMessageIds: [user.id,assistant.id] });
  await repo.put('task_queue', job);
  await drainQueue(settings);
  const after = await repo.get('task_queue', job.id, a.id);
  expect({ calls: mock.generate.mock.calls.length, completed: after?.status === 'complete' }).toEqual({ calls: 0, completed: false });
});

test('BUG-04: activating expired short memory must make it available to context, not falsely mark an unusable record active', async () => {
  const m = memory(a, 'short', 'REACTIVATED_SCENE_MARKER', { expiresAt: '2020-01-01T00:00:00.000Z' });
  await editMemory(m, 'audit');
  await expireShortMemories(a.id);
  const archived = (await repo.get('short_memories', m.id, a.id))!;
  expect(archived.status).toBe('archived');
  await editMemory({ ...archived, status: 'active' }, 'Diaktifkan kembali manual.');
  const active = (await repo.get('short_memories', m.id, a.id))!;
  const context = await buildContext(a, 'scene', settings.engine);
  expect({ status: active.status, presentInContext: context.system.includes('REACTIVATED_SCENE_MARKER') }).toEqual({ status: 'active', presentInContext: true });
});

test('BUG-04b: restoring the expiry version must also produce a usable short memory', async () => {
  const m = memory(a, 'short', 'RESTORED_SCENE_MARKER', { expiresAt: '2020-01-01T00:00:00.000Z' });
  await editMemory(m, 'audit');
  await expireShortMemories(a.id);
  const version = (await repo.forSession('memory_versions', a.id)).find(v => v.changeType === 'expire')!;
  await restoreMemory(version.id,a.id);
  const context = await buildContext(a,'scene',settings.engine);
  expect(context.system).toContain('RESTORED_SCENE_MARKER');
});

test('BUG-05: deleting from a stale lore editor should retain the latest stored revision in deletion history', async () => {
  const original = lore(a, 'OLD_LORE_CONTENT');
  await saveLore(original);
  await saveLore({ ...original, content: 'LATEST_SAVED_CONTENT' });
  await removeLore(original);
  const deleted = (await repo.forSession('lore_versions', a.id)).find(v => v.reason === 'Sebelum penghapusan');
  expect(deleted?.content).toBe('LATEST_SAVED_CONTENT');
});
