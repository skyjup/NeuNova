import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import { Repository } from '../../src/database/repositories/repository';
import { IndexedDBDriver } from '../../src/database/adapters/indexeddb';
import { schemas, stamp, ProfileSchema, type Session, type LoreEntry } from '../../src/types/domain';
import { defaultSettings } from '../../src/types/defaults';
import { createSession, deleteSession, duplicateSession } from '../../src/sessions/service';
import {
  saveLore,
  linkLore,
  unlinkLore,
  removeLore,
  restoreLore,
  loreLinkMembers,
  importLocalLore,
} from '../../src/lore/engine';
import { editMemory } from '../../src/memory/engine';
import { buildContext } from '../../src/ai/context/builder';
import {
  makeFullPackage,
  makeSessionPackage,
  importPackage,
  validatePackage,
} from '../../src/import-export/packages';
let repository: Repository, a: Session, b: Session, c: Session;
const make = (session: Session, content = 'Shared harbor lore') =>
  schemas.lore_entries.parse({
    ...stamp(),
    sessionId: session.id,
    title: 'Harbor',
    category: 'World',
    content,
    mandatory: true,
    keywords: ['harbor'],
  });
const get = (e: LoreEntry) => repository.get('lore_entries', e.id, e.sessionId).then((x) => x!);
beforeEach(async () => {
  repository = new Repository(new IndexedDBDriver(`links-${crypto.randomUUID()}`));
  await repository.put('app_settings', defaultSettings());
  [a, b, c] = await Promise.all(
    ['A', 'B', 'C'].map((title) =>
      createSession(title, ProfileSchema.parse({ name: title }), undefined, repository),
    ),
  );
});
afterEach(() => repository.driver.close());

test('lore is local by default; only an explicit action creates replicas in selected sessions', async () => {
  const source = await saveLore(make(a), 54000, repository);
  expect(await repository.forSession('lore_entries', b.id)).toHaveLength(0);
  const linked = await linkLore(source, [b.id], repository);
  const [copy] = await repository.forSession('lore_entries', b.id);
  expect(copy.id).not.toBe(source.id);
  expect(copy.sessionId).toBe(b.id);
  expect(copy.linkId).toBe(linked.source.linkId);
  expect(await repository.forSession('lore_entries', c.id)).toHaveLength(0);
  expect(await loreLinkMembers(source.id, a.id, repository)).toHaveLength(2);
});
test('bidirectional sync changes only the chosen section and never copies memory or messages', async () => {
  const source = await saveLore(make(a, 'LINKED_INITIAL'), 54000, repository);
  const unrelatedA = await saveLore(make(a, 'PRIVATE_LORE_A'), 54000, repository);
  const unrelatedB = await saveLore(make(b, 'PRIVATE_LORE_B'), 54000, repository);
  const localC = await saveLore(make(c, 'PRIVATE_LORE_C'), 54000, repository);
  for (const session of [a, b, c])
    for (const layer of ['long', 'short'] as const)
      await editMemory(
        schemas.long_memories.parse({
          ...stamp(),
          sessionId: session.id,
          layer,
          content: `PRIVATE_MEMORY_${session.title}_${layer}`,
          confidence: 1,
          sourceType: 'confirmed',
        }),
        'test',
        repository,
      );
  const memoryBefore = JSON.stringify(
    await Promise.all(
      [a, b, c].flatMap((s) =>
        ['long_memories', 'short_memories', 'memory_versions', 'memory_logs', 'messages'].map((t) =>
          repository.forSession(t as 'long_memories', s.id),
        ),
      ),
    ),
  );
  await linkLore(source, [b.id], repository);
  const linkedB = (await repository.forSession('lore_entries', b.id)).find((e) => e.linkId)!;
  await saveLore(
    {
      ...linkedB,
      content: 'LINKED_UPDATED_FROM_B',
      title: 'Shared title',
      keywords: ['lighthouse'],
      category: 'Locations',
      mandatory: true,
    },
    54000,
    repository,
  );
  expect((await get(source)).content).toBe('LINKED_UPDATED_FROM_B');
  expect((await get(source)).title).toBe('Shared title');
  expect((await get(unrelatedA)).content).toBe('PRIVATE_LORE_A');
  expect((await get(unrelatedB)).content).toBe('PRIVATE_LORE_B');
  expect((await get(localC)).content).toBe('PRIVATE_LORE_C');
  const memoryAfter = JSON.stringify(
    await Promise.all(
      [a, b, c].flatMap((s) =>
        ['long_memories', 'short_memories', 'memory_versions', 'memory_logs', 'messages'].map((t) =>
          repository.forSession(t as 'long_memories', s.id),
        ),
      ),
    ),
  );
  expect(memoryAfter).toBe(memoryBefore);
  const contextA = JSON.stringify(
    await buildContext(a, 'harbor', defaultSettings().engine, undefined, repository),
  );
  expect(contextA).toContain('LINKED_UPDATED_FROM_B');
  expect(contextA).toContain('PRIVATE_MEMORY_A_long');
  expect(contextA).toContain('PRIVATE_MEMORY_A_short');
  expect(contextA).not.toContain('PRIVATE_MEMORY_B');
  expect(contextA).not.toContain('PRIVATE_LORE_B');
  expect(contextA).not.toContain('PRIVATE_MEMORY_C');
});
test('unlinking one of three sessions preserves its content and keeps the remaining peers synchronized', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id, c.id], repository);
  const copyB = (await repository.forSession('lore_entries', b.id))[0];
  const local = await unlinkLore(copyB, repository);
  expect(local.linkId).toBeUndefined();
  expect(local.content).toBe(source.content);
  await saveLore({ ...(await get(source)), content: 'A and C only' }, 54000, repository);
  expect((await repository.forSession('lore_entries', c.id))[0].content).toBe('A and C only');
  expect((await get(copyB)).content).toBe(source.content);
  expect(await loreLinkMembers(source.id, a.id, repository)).toHaveLength(2);
});
test('unlinking a pair leaves two independent local sections', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id], repository);
  const copy = (await repository.forSession('lore_entries', b.id))[0];
  await unlinkLore(copy, repository);
  expect((await get(source)).linkId).toBeUndefined();
  expect((await get(copy)).linkId).toBeUndefined();
  await saveLore({ ...(await get(source)), content: 'Only A' }, 54000, repository);
  expect((await get(copy)).content).not.toBe('Only A');
});
test('delete and restore are local, preserve the latest version and do not silently reconnect old peers', async () => {
  const original = await saveLore(make(a, 'Old'), 54000, repository);
  await linkLore(original, [b.id], repository);
  const source = await get(original);
  await saveLore({ ...source, content: 'LATEST' }, 54000, repository);
  const latest = await get(source);
  await removeLore(original, repository);
  const [copyB] = await repository.forSession('lore_entries', b.id);
  expect(copyB.content).toBe('LATEST');
  const deleted = (await repository.forSession('lore_versions', a.id)).find(
    (v) => v.reason === 'Sebelum penghapusan',
  )!;
  expect(deleted.content).toBe('LATEST');
  await expect(saveLore({ ...original, content: 'Stale resurrection' }, 54000, repository)).rejects.toThrow(
    'dihapus',
  );
  const restored = await restoreLore(deleted.id, a.id, 54000, repository);
  expect(restored.version).toBeGreaterThan(latest.version);
  expect(restored.linkId).toBeUndefined();
  await saveLore({ ...restored, content: 'Restored locally' }, 54000, repository);
  expect((await get(copyB)).content).toBe('LATEST');
});
test('deleting a conversation keeps other conversations, their lore and their memories intact', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id, c.id], repository);
  const bBefore = JSON.stringify(await repository.forSession('lore_entries', b.id));
  await deleteSession(a.id, repository);
  expect(JSON.stringify(await repository.forSession('lore_entries', b.id))).toBe(bBefore);
  const copyB = (await repository.forSession('lore_entries', b.id))[0];
  await saveLore({ ...copyB, content: 'B and C survive' }, 54000, repository);
  expect((await repository.forSession('lore_entries', c.id))[0].content).toBe('B and C survive');
  expect(validatePackage(JSON.stringify(await makeFullPackage(repository))).records.sessions).toHaveLength(2);
});

test('link capacity validation is all-or-nothing across every destination', async () => {
  const source = await saveLore(make(a, 'x'.repeat(200)), 54000, repository);
  await repository.put('sessions', { ...b, engineOverrides: { loreLimit: 1000 } });
  await saveLore(make(b, 'y'.repeat(900)), 54000, repository);
  await expect(linkLore(source, [c.id, b.id], repository)).rejects.toThrow('kapasitas');
  expect((await get(source)).linkId).toBeUndefined();
  expect(await repository.forSession('lore_entries', c.id)).toHaveLength(0);
  expect(await repository.forSession('lore_entries', b.id)).toHaveLength(1);
});
test('an oversized linked edit fails without partial updates or history writes', async () => {
  const source = await saveLore(make(a, 'x'.repeat(100)), 54000, repository);
  await repository.put('sessions', { ...b, engineOverrides: { loreLimit: 1000 } });
  await saveLore(make(b, 'y'.repeat(850)), 54000, repository);
  await linkLore(source, [b.id], repository);
  const before = await get(source);
  const history = await repository.forSession('lore_versions', a.id);
  await expect(saveLore({ ...before, content: 'z'.repeat(200) }, 54000, repository)).rejects.toThrow(
    'kapasitas',
  );
  expect(await get(source)).toEqual(before);
  expect((await repository.forSession('lore_entries', b.id)).find((e) => e.linkId)?.content).toBe(
    'x'.repeat(100),
  );
  expect(await repository.forSession('lore_versions', a.id)).toEqual(history);
});
test('foreign entry ownership, missing destination and implicit linking are rejected', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await expect(saveLore({ ...source, sessionId: b.id, content: 'bad' }, 54000, repository)).rejects.toThrow(
    'lintas',
  );
  await expect(linkLore(source, [b.id, 'missing-session'], repository)).rejects.toThrow('tidak ditemukan');
  await expect(saveLore({ ...make(b), linkId: crypto.randomUUID() }, 54000, repository)).rejects.toThrow(
    'eksplisit',
  );
  expect(await repository.forSession('lore_entries', b.id)).toHaveLength(0);
  expect((await get(source)).linkId).toBeUndefined();
});
test('optimistic versions prevent stale writes and preserve the newer contents', async () => {
  const source = await saveLore(make(a, 'original'), 54000, repository);
  await saveLore({ ...source, content: 'newest' }, 54000, repository);
  await expect(
    saveLore({ ...source, title: 'only rename from stale editor' }, 54000, repository),
  ).rejects.toThrow('revisi');
  expect((await get(source)).content).toBe('newest');
});
test('failed linked transaction publishes no replica or link metadata', async () => {
  const source = await saveLore(make(a), 54000, repository);
  const spy = vi.spyOn(repository, 'transaction').mockRejectedValueOnce(new Error('quota'));
  await expect(linkLore(source, [b.id], repository)).rejects.toThrow('quota');
  spy.mockRestore();
  expect((await get(source)).linkId).toBeUndefined();
  expect(await repository.forSession('lore_entries', b.id)).toHaveLength(0);
});
test('full backups preserve internal groups but imported groups cannot reach the original sessions', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id], repository);
  const original = await get(source);
  const pack = validatePackage(JSON.stringify(await makeFullPackage(repository)));
  expect(pack.schemaVersion).toBe(2);
  const imported = await importPackage(pack, false, repository);
  const copied = (
    await Promise.all(imported.sessionIds.map((id) => repository.forSession('lore_entries', id)))
  ).flat();
  expect(copied).toHaveLength(2);
  expect(copied[0].linkId).toBe(copied[1].linkId);
  expect(copied[0].linkId).not.toBe(original.linkId);
  await saveLore({ ...copied[0], content: 'import group only' }, 54000, repository);
  expect((await get(copied[1])).content).toBe('import group only');
  expect((await get(source)).content).toBe(original.content);
});
test('single-session exports, session duplication and local lore imports do not retain live links', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id], repository);
  const linked = await get(source);
  const pack = validatePackage(JSON.stringify(await makeSessionPackage(a.id, repository)));
  expect(pack.records.lore_entries?.[0].linkId).toBeUndefined();
  const duplicate = await duplicateSession(a.id, 'all', repository);
  expect((await repository.forSession('lore_entries', duplicate.id))[0].linkId).toBeUndefined();
  const [local] = await importLocalLore([linked], c.id, 54000, repository);
  expect(local.linkId).toBeUndefined();
  await saveLore({ ...local, content: 'Only C' }, 54000, repository);
  expect((await get(source)).content).toBe(linked.content);
});
test('a remaining single peer exports as local lore after its other conversation is deleted', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id], repository);
  await deleteSession(a.id, repository);
  const pack = validatePackage(JSON.stringify(await makeFullPackage(repository)));
  expect(pack.records.lore_entries?.[0].linkId).toBeUndefined();
});
test('package validation rejects partial, conflicting and identity-colliding lore groups', async () => {
  const source = await saveLore(make(a), 54000, repository);
  await linkLore(source, [b.id], repository);
  const pack = await makeFullPackage(repository);
  const partial = structuredClone(pack);
  partial.records.lore_entries!.pop();
  expect(() => validatePackage(JSON.stringify(partial))).toThrow('lengkap');
  const inconsistent = structuredClone(pack);
  inconsistent.records.lore_entries![1].content = 'different';
  expect(() => validatePackage(JSON.stringify(inconsistent))).toThrow('konsisten');
  const collision = structuredClone(pack);
  collision.records.lore_entries!.forEach((e) => {
    e.linkId = a.id;
  });
  expect(() => validatePackage(JSON.stringify(collision))).toThrow('bertabrakan');
  const duplicate = structuredClone(pack);
  duplicate.records.lore_entries!.push({ ...duplicate.records.lore_entries![0], id: crypto.randomUUID() });
  expect(() => validatePackage(JSON.stringify(duplicate))).toThrow('satu bagian');
  const legacy = { ...pack, schemaVersion: 1 };
  expect(() => validatePackage(JSON.stringify(legacy))).toThrow('versi 2');
});
test('legacy v1 backups still import while unknown future schema versions fail closed', async () => {
  await saveLore(make(a), 54000, repository);
  const pack = await makeSessionPackage(a.id, repository);
  const legacy = validatePackage(JSON.stringify({ ...pack, schemaVersion: 1 }));
  expect((await importPackage(legacy, false, repository)).sessionIds).toHaveLength(1);
  expect(() => validatePackage(JSON.stringify({ ...pack, schemaVersion: 99 }))).toThrow();
});
