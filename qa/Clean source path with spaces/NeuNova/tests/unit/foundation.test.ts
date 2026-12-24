import { describe, expect, test, afterEach } from 'vitest';
import { Repository } from '../../src/database/repositories/repository';
import { IndexedDBDriver } from '../../src/database/adapters/indexeddb';
import { createSession, duplicateSession, deleteSession } from '../../src/sessions/service';
import { ProfileSchema, schemas, stamp } from '../../src/types/domain';
import { defaultNodes, defaultSettings } from '../../src/types/defaults';
import { dueMaintenance, applyProposals, editMemory, restoreMemory } from '../../src/memory/engine';
import { retrieveLore, saveLore } from '../../src/lore/engine';
const db = new IndexedDBDriver(`test-${crypto.randomUUID()}`);
const repo = new Repository(db);
const profile = ProfileSchema.parse({ name: 'Test' });
afterEach(async () => {
  for (const s of await repo.all('sessions')) await deleteSession(s.id, repo);
});
describe('Foundation', () => {
  test('39 slots, 13 for each provider, only three enabled by default', () => {
    const nodes = defaultNodes(defaultSettings());
    expect(nodes).toHaveLength(39);
    expect(nodes.filter((n) => n.enabled)).toHaveLength(3);
    expect(nodes.filter((n) => n.provider === 'gemini')).toHaveLength(13);
  });
  test('profile description is limited to 750', () => {
    expect(() => ProfileSchema.parse({ name: 'x', description: 'a'.repeat(751) })).toThrow();
  });
  test('sessions persist and reject unscoped memory queries', async () => {
    const a = await createSession('A', profile, undefined, repo);
    const b = await createSession('B', profile, undefined, repo);
    const m = schemas.long_memories.parse({
      ...stamp(),
      sessionId: a.id,
      layer: 'long',
      content: 'A fact',
      sourceType: 'player',
      confidence: 0.9,
    });
    await repo.put('long_memories', m);
    expect(await repo.forSession('long_memories', b.id)).toEqual([]);
    await expect(repo.all('long_memories')).rejects.toThrow('Session scope');
    await expect(repo.get('long_memories', m.id, b.id)).rejects.toThrow('lintas');
    expect((await repo.get('sessions', a.id))?.title).toBe('A');
  });
  test('duplicates deeply remap IDs and do not share memories', async () => {
    const a = await createSession('A', profile, undefined, repo);
    const m = schemas.long_memories.parse({
      ...stamp(),
      sessionId: a.id,
      layer: 'long',
      content: 'A fact',
      sourceType: 'player',
      confidence: 0.9,
    });
    await repo.put('long_memories', m);
    const b = await duplicateSession(a.id, 'all', repo);
    const memories = await repo.forSession('long_memories', b.id);
    expect(memories).toHaveLength(1);
    expect(memories[0].id).not.toBe(m.id);
    expect(memories[0].sessionId).toBe(b.id);
  });
  test('scheduled maintenance has T2 then T3 order', () => {
    const config = defaultSettings().engine;
    expect(dueMaintenance(1, config)).toEqual([]);
    expect(dueMaintenance(2, config)).toEqual(['short-memory']);
    expect(dueMaintenance(5, config)).toEqual(['long-memory']);
    expect(dueMaintenance(10, config)).toEqual(['long-memory', 'short-memory']);
  });
  test('lore limit preserves previously saved lore', async () => {
    const a = await createSession('A', profile, undefined, repo);
    const l = schemas.lore_entries.parse({
      ...stamp(),
      sessionId: a.id,
      title: 'A',
      category: 'World',
      content: 'original',
    });
    await saveLore(l, 54000, repo);
    await expect(saveLore({ ...l, content: 'a'.repeat(54001) }, 54000, repo)).rejects.toThrow();
    expect((await repo.forSession('lore_entries', a.id))[0].content).toBe('original');
  });
  test('mandatory lore survives low keyword relevance', () => {
    const l = schemas.lore_entries.parse({
      ...stamp(),
      sessionId: 's',
      title: 'Core',
      category: 'Rules',
      content: 'Do not control the player',
      mandatory: true,
    });
    expect(retrieveLore([l], 'ocean', 5).entries).toHaveLength(1);
    expect(retrieveLore([l], 'ocean', 5).overflow).toBe(true);
  });
  test('memory proposal rejects invalid source and deduplicates', async () => {
    const a = await createSession('A', profile, undefined, repo);
    const change = {
      action: 'add',
      content: 'Lyra knows the stars.',
      sourceType: 'confirmed',
      confidence: 1,
      sourceMessageIds: ['source'],
      reason: 'Established',
    };
    const invalid = await applyProposals(a.id, 'long', { changes: [change] }, new Set(), 20, repo);
    expect(invalid.applied).toBe(0);
    await applyProposals(a.id, 'long', { changes: [change, change] }, new Set(['source']), 20, repo);
    expect(await repo.forSession('long_memories', a.id)).toHaveLength(1);
  });
  test('manual memory changes are reversible', async () => {
    const a = await createSession('A', profile, undefined, repo);
    const m = schemas.long_memories.parse({
      ...stamp(),
      sessionId: a.id,
      layer: 'long',
      content: 'before',
      sourceType: 'player',
      confidence: 1,
    });
    await editMemory(m, 'manual', repo);
    await editMemory({ ...m, content: 'after' }, 'edit', repo);
    const versions = await repo.forSession('memory_versions', a.id);
    const edit = versions.find((v) => v.before?.content === 'before')!;
    await restoreMemory(edit.id, a.id, repo);
    expect((await repo.get('long_memories', m.id, a.id))?.content).toBe('before');
  });
  test('transaction prevents orphan records', async () => {
    const m = schemas.long_memories.parse({
      ...stamp(),
      sessionId: 'missing',
      layer: 'long',
      content: 'x',
      sourceType: 'player',
      confidence: 1,
    });
    await expect(repo.put('long_memories', m)).rejects.toThrow('induk');
  });
});
