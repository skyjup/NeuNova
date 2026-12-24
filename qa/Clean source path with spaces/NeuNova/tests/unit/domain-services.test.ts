import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { IndexedDBDriver } from '../../src/database/adapters/indexeddb';
import { Repository } from '../../src/database/repositories/repository';
import { schemas, ProfileSchema, stamp, now } from '../../src/types/domain';
import { defaultSettings } from '../../src/types/defaults';
import { createSession, duplicateSession } from '../../src/sessions/service';
import {
  makeFullPackage,
  makeSessionPackage,
  importPackage,
  validatePackage,
  createCheckpoint,
} from '../../src/import-export/packages';
import { saveLore, removeLore, retrieveLore } from '../../src/lore/engine';
import { applyProposals, editMemory, expireShortMemories } from '../../src/memory/engine';
import { advanceWorld, relationshipSignal, changeResource } from '../../src/world/engine';
import { buildContext } from '../../src/ai/context/builder';
import {
  boundaryInstructions,
  threadsContext,
  resourcesContext,
  narrativeRecall,
  sceneDirection,
  repetitiveOpenings,
  reviewResponse,
} from '../../src/ai/features/narrative';
import { remapReferences } from '../../src/core/remap';
import { BUILTIN_STORIES } from '../../src/app/seed';
let repository: Repository;
const profile = ProfileSchema.parse({ name: 'Tester' });
beforeEach(() => {
  repository = new Repository(new IndexedDBDriver(`domain-${crypto.randomUUID()}`));
});
afterEach(() => repository.driver.close());
const proposal = (content: string) => ({
  action: 'add',
  content,
  confidence: 0.9,
  sourceType: 'observation',
  sourceMessageIds: ['evidence'],
  reason: 'Observed directly',
});

describe('Scoped packages and continuity', () => {
  test('full multi-session backup round-trips as independent copies, no credential fields, consent reset', async () => {
    await repository.put('app_settings', { ...defaultSettings(), consent: true });
    const a = await createSession('A', profile, BUILTIN_STORIES[0], repository);
    await createSession('B', profile, BUILTIN_STORIES[1], repository);
    const pack = validatePackage(JSON.stringify(await makeFullPackage(repository)));
    const imported = await importPackage(pack, true, repository);
    expect(imported.sessionIds).toHaveLength(2);
    expect((await repository.get('app_settings', 'settings'))?.consent).toBe(false);
    expect((await repository.all('sessions')).length).toBe(4);
    const copy = imported.sessionIds[0];
    expect(copy).not.toBe(a.id);
    expect((await repository.forSession('characters', copy)).every((c) => c.sessionId === copy)).toBe(true);
    expect(JSON.stringify(pack)).not.toMatch(/apiKey|authorization|vault|test-fixture-not-a-real-key/);
  });
  test('cross-session and missing character references reject before any writes', async () => {
    const a = await createSession('A', profile, BUILTIN_STORIES[0], repository);
    const b = await createSession('B', profile, BUILTIN_STORIES[0], repository);
    const pack = await makeFullPackage(repository);
    const state = pack.records.npc_states!.find((n) => n.sessionId === a.id)!;
    state.characterId = (await repository.forSession('characters', b.id))[0].id;
    expect(() => validatePackage(JSON.stringify(pack))).toThrow('lintas');
    state.characterId = 'missing';
    expect(() => validatePackage(JSON.stringify(pack))).toThrow('wajib');
  });
  test('global ID collisions and oversized assets are rejected', async () => {
    await createSession('A', profile, undefined, repository);
    const pack = await makeFullPackage(repository);
    pack.records.characters = [
      schemas.characters.parse({ ...stamp(), id: pack.records.sessions![0].id, name: 'Collision' }),
    ];
    expect(() => validatePackage(JSON.stringify(pack))).toThrow('duplikat');
    const story = structuredClone(BUILTIN_STORIES[0]);
    story.data.lore = [0, 1].map(() => ({
      title: 'x',
      category: 'x',
      content: 'a'.repeat(30000),
      mandatory: false,
      version: 1,
      keywords: [],
    }));
    await expect(createSession('Bad', profile, story, repository)).rejects.toThrow('kapasitas');
  });
  test('remapping rewrites identities but never narrative prose that happens to equal an ID', () => {
    expect(
      remapReferences(
        { id: 'old', content: 'old', sourceMessageIds: ['old'], data: { title: 'old' } },
        new Map([['old', 'new']]),
      ),
    ).toEqual({ id: 'new', content: 'old', sourceMessageIds: ['new'], data: { title: 'old' } });
  });
  test.each(['all', 'lore', 'configuration', 'no-history', 'no-memories'] as const)(
    'duplicate %s never shares IDs or scope',
    async (mode) => {
      const original = await createSession('Original', profile, BUILTIN_STORIES[0], repository);
      const memory = schemas.long_memories.parse({
        ...stamp(),
        sessionId: original.id,
        layer: 'long',
        content: 'fact',
        confidence: 0.9,
        sourceType: 'observation',
        sourceMessageIds: [(await repository.forSession('messages', original.id))[0].id],
      });
      await editMemory(memory, 'Add manually', repository);
      const copy = await duplicateSession(original.id, mode, repository);
      const pack = await makeSessionPackage(copy.id, repository);
      expect(() => validatePackage(JSON.stringify(pack))).not.toThrow();
      const rows = Object.values(pack.records).flat();
      expect(rows.every((r) => !('sessionId' in r) || r.sessionId === copy.id)).toBe(true);
      if (mode === 'no-history') {
        expect(pack.records.messages).toHaveLength(0);
        expect(pack.records.long_memories![0].sourceMessageIds).toEqual([]);
        expect(pack.records.long_memories![0].status).toBe('uncertain');
      }
      if (mode === 'no-memories') expect(pack.records.long_memories).toHaveLength(0);
    },
  );
  test('checkpoint forks instead of overwriting, rejects unfinished generation', async () => {
    const s = await createSession('Checkpoint', profile, undefined, repository);
    await createCheckpoint(s.id, 'Before', repository);
    const checkpoint = (await repository.forSession('backups', s.id))[0];
    const imported = await importPackage(validatePackage(checkpoint.data!), false, repository);
    expect(imported.sessionIds[0]).not.toBe(s.id);
    expect((await repository.get('sessions', s.id))?.title).toBe('Checkpoint');
    await repository.put(
      'messages',
      schemas.messages.parse({
        ...stamp(),
        sessionId: s.id,
        role: 'assistant',
        content: '',
        status: 'streaming',
      }),
    );
    await expect(createCheckpoint(s.id, 'During', repository)).rejects.toThrow('generasi');
  });
});

describe('Memory and lore invariants', () => {
  test('failed parse preserves valid memories and protected rows cannot be edited by AI', async () => {
    const s = await createSession('A', profile, undefined, repository);
    const m = schemas.long_memories.parse({
      ...stamp(),
      sessionId: s.id,
      layer: 'long',
      content: 'Protected fact',
      confidence: 1,
      sourceType: 'confirmed',
      protected: true,
    });
    await editMemory(m, 'manual', repository);
    await expect(
      applyProposals(s.id, 'long', { changes: [{ nonsense: true }] }, new Set(['evidence']), 20, repository),
    ).rejects.toThrow();
    const result = await applyProposals(
      s.id,
      'long',
      { changes: [{ ...proposal('New fact'), action: 'update', memoryId: m.id }] },
      new Set(['evidence']),
      20,
      repository,
    );
    expect(result.applied).toBe(0);
    expect((await repository.get('long_memories', m.id, s.id))?.content).toBe('Protected fact');
  });
  test('caps remain maxima, revival of archived row cannot bypass capacity', async () => {
    const s = await createSession('A', profile, undefined, repository);
    await applyProposals(
      s.id,
      'short',
      { changes: Array.from({ length: 7 }, (_, i) => proposal(`Observed ${i}`)) },
      new Set(['evidence']),
      1000,
      repository,
    );
    expect(await repository.forSession('short_memories', s.id)).toHaveLength(5);
    const archived = schemas.short_memories.parse({
      ...stamp(),
      sessionId: s.id,
      layer: 'short',
      content: 'old',
      confidence: 1,
      sourceType: 'confirmed',
      status: 'archived',
    });
    await repository.put('short_memories', archived);
    expect(
      (
        await applyProposals(
          s.id,
          'short',
          { changes: [{ ...proposal('Revival'), action: 'update', memoryId: archived.id }] },
          new Set(['evidence']),
          5,
          repository,
        )
      ).applied,
    ).toBe(0);
  });
  test('contradictions stay uncertain and expiry is logged/reversible, not permanent deletion', async () => {
    const s = await createSession('A', profile, undefined, repository);
    await applyProposals(
      s.id,
      'long',
      { changes: [proposal('Gate is open'), proposal('Gate is not open')] },
      new Set(['evidence']),
      20,
      repository,
    );
    expect((await repository.forSession('long_memories', s.id)).some((m) => m.status === 'uncertain')).toBe(
      true,
    );
    const m = schemas.short_memories.parse({
      ...stamp(),
      sessionId: s.id,
      layer: 'short',
      content: 'Temporary scene',
      sourceType: 'observation',
      confidence: 0.8,
      expiresAt: '2020-01-01T00:00:00.000Z',
    });
    await repository.put('short_memories', m);
    await expireShortMemories(s.id, repository);
    expect((await repository.get('short_memories', m.id, s.id))?.status).toBe('archived');
    expect(
      (await repository.forSession('memory_versions', s.id)).some((v) => v.changeType === 'expire'),
    ).toBe(true);
  });
  test('manual capacity respects session overrides', async () => {
    const s = await createSession('A', profile, undefined, repository);
    await repository.put('sessions', { ...s, engineOverrides: { longCapacity: 1 } });
    const memory = () =>
      schemas.long_memories.parse({
        ...stamp(),
        sessionId: s.id,
        layer: 'long',
        content: 'Manual fact',
        confidence: 1,
        sourceType: 'confirmed',
      });
    await editMemory(memory(), 'one', repository);
    await expect(editMemory(memory(), 'two', repository)).rejects.toThrow('Kapasitas');
  });
  test('lore versions retain mandatory flag/keywords; removal keeps restore data', async () => {
    const s = await createSession('A', profile, undefined, repository);
    const l = schemas.lore_entries.parse({
      ...stamp(),
      sessionId: s.id,
      title: 'Rule',
      category: 'Core',
      content: 'No mind reading',
      keywords: ['boundary'],
      mandatory: true,
    });
    await saveLore(l, 54000, repository);
    await saveLore({ ...l, content: 'No player control' }, 54000, repository);
    await removeLore(l, repository);
    const versions = await repository.forSession('lore_versions', s.id);
    expect(versions[0].mandatory).toBe(true);
    expect(versions[0].keywords).toEqual(['boundary']);
    expect(versions.some((v) => v.reason === 'Sebelum penghapusan')).toBe(true);
  });
  test('lore retrieval ranks matching passages, omits irrelevant and deduplicates', () => {
    const make = (content: string, mandatory = false) =>
      schemas.lore_entries.parse({
        ...stamp(),
        sessionId: 's',
        title: 'entry',
        category: 'world',
        content,
        mandatory,
      });
    const lore = [
      make('Never control player.', true),
      make('Harbor is made of glass.'),
      make('Desert has red sand.'),
      make('Harbor is made of glass.'),
    ];
    expect(retrieveLore(lore, 'glass harbor', 1000).entries.map((e) => e.content)).toEqual([
      'Never control player.',
      'Harbor is made of glass.',
    ]);
  });
});

describe('Living world and narrative capabilities', () => {
  test('schedule and delayed consequences advance without omniscient fact transfer or AI requests', async () => {
    const s = await createSession('World', profile, BUILTIN_STORIES[0], repository);
    const npc = (await repository.forSession('npc_states', s.id))[0];
    const w = (await repository.forSession('world_states', s.id))[0];
    await repository.put('npc_schedules', {
      ...stamp(),
      sessionId: s.id,
      characterId: npc.characterId,
      entries: [{ start: 1000, end: 1300, location: 'Tower', activity: 'Watch' }],
    });
    await repository.put('world_events', {
      ...stamp(),
      sessionId: s.id,
      title: 'Rain',
      description: 'Weather',
      dueMinute: w.minute + 10,
      state: 'pending',
      effects: [{ condition: 'Wet ground' }],
    });
    await advanceWorld(s.id, 20, defaultSettings().engine, repository);
    const after = (await repository.forSession('npc_states', s.id)).find((n) => n.id === npc.id)!;
    expect(after.location).toBe('Tower');
    expect(after.knownFacts).toEqual(npc.knownFacts);
    expect((await repository.forSession('world_states', s.id))[0].conditions).toContain('Wet ground');
    expect((await repository.forSession('world_events', s.id))[0].state).toBe('occurred');
  });
  test('pause and bounded ticks prevent runaway simulation', async () => {
    const s = await createSession('World', profile, undefined, repository);
    const w = (await repository.forSession('world_states', s.id))[0];
    await repository.put('world_states', { ...w, paused: true });
    await advanceWorld(s.id, 20, defaultSettings().engine, repository);
    expect((await repository.forSession('world_states', s.id))[0].minute).toBe(w.minute);
    await expect(advanceWorld(s.id, 10000, defaultSettings().engine, repository)).rejects.toThrow();
  });
  test('relationship signals bounded and deduplicated; cross-session NPCs rejected', async () => {
    const s = await createSession('World', profile, BUILTIN_STORIES[0], repository);
    const [c] = await repository.forSession('characters', s.id);
    await relationshipSignal(s.id, c.id, 'player', 100, -100, 'source', repository);
    await relationshipSignal(s.id, c.id, 'player', 100, 100, 'source', repository);
    expect((await repository.forSession('relationships', s.id))[0]).toMatchObject({
      trust: 5,
      affinity: -5,
      evidence: ['source'],
    });
    await expect(
      relationshipSignal(s.id, 'other-session-npc', 'player', 1, 1, 's', repository),
    ).rejects.toThrow('luar');
  });
  test('inventory updates are atomic under concurrent changes, cannot become negative', async () => {
    const s = await createSession('A', profile, undefined, repository);
    await Promise.all([
      changeResource(s.id, 'Coin', 2, repository),
      changeResource(s.id, 'Coin', 3, repository),
    ]);
    expect((await repository.get('sessions', s.id))?.resources[0].quantity).toBe(5);
    expect(await repository.forSession('world_events', s.id)).toHaveLength(2);
    await expect(changeResource(s.id, 'Coin', -6, repository)).rejects.toThrow('negatif');
    expect((await repository.get('sessions', s.id))?.resources[0].quantity).toBe(5);
  });
  test('adaptive context keeps agency and boundaries, selects identity and excludes other session lore', async () => {
    const a = await createSession('A', profile, undefined, repository);
    const b = await createSession('B', profile, undefined, repository);
    await saveLore(
      schemas.lore_entries.parse({
        ...stamp(),
        sessionId: b.id,
        title: 'PRIVATE_B',
        category: 'Secret',
        content: 'PRIVATE_B',
        mandatory: true,
      }),
      54000,
      repository,
    );
    const scoped = {
      ...a,
      boundaries: 'No body horror',
      threads: [{ id: 'thread-a', title: 'Missing map', resolved: false }],
      resources: [{ id: 'coin', name: 'Coin', quantity: 4 }],
    };
    const ctx = await buildContext(scoped, '-', defaultSettings().engine, undefined, repository);
    expect(ctx.system).toContain('NO new player action');
    expect(ctx.system).toContain('No body horror');
    expect(ctx.system).toContain('Missing map');
    expect(ctx.system).toContain('Coin: 4');
    expect(ctx.system).not.toContain('PRIVATE_B');
    expect(ctx.estimatedTokens).toBeLessThan(defaultSettings().engine.contextBudget);
    expect(ctx.messages.at(-1)?.content).toBe('-');
  });
  test('mandatory overflow rejects rather than silently removing instructions', async () => {
    const s = await createSession('A', profile, undefined, repository);
    await saveLore(
      schemas.lore_entries.parse({
        ...stamp(),
        sessionId: s.id,
        title: 'Core',
        category: 'Rules',
        content: 'x'.repeat(18000),
        mandatory: true,
      }),
      54000,
      repository,
    );
    await expect(
      buildContext(s, '-', { ...defaultSettings().engine, contextBudget: 2000 }, undefined, repository),
    ).rejects.toThrow('wajib');
  });
  test('scene director, naturalizer, recall and self-review have observable behavior', () => {
    const message = (content: string) =>
      schemas.messages.parse({ ...stamp(), sessionId: 's', role: 'assistant', content, status: 'complete' });
    expect(sceneDirection([message('Where?'), message('Now?')])).toContain(
      'avoid ending every turn with a question',
    );
    expect(repetitiveOpenings([message('Silver lamps burn overhead')])).toContain('Silver lamps');
    expect(reviewResponse('You decide to walk away.', [], [])).toHaveLength(1);
    const event = schemas.world_events.parse({
      ...stamp(),
      sessionId: 's',
      title: 'Broken tower',
      description: 'A storm',
      dueMinute: 1,
      state: 'occurred',
      effects: [],
    });
    expect(narrativeRecall([event], 'tower')).toHaveLength(1);
  });
  test('additional modules are controllable and never choose a player action', async () => {
    const s = await createSession('A', profile, undefined, repository);
    expect(boundaryInstructions(s)).toBe('');
    expect(threadsContext(s)).toBe('');
    expect(resourcesContext(s)).toBe('');
    const input = {
      ...s,
      boundaries: 'Fade to black',
      threads: [{ id: 't', title: 'Hidden key', resolved: true }],
    };
    expect(boundaryInstructions(input)).toContain('Never infer consent');
    expect(threadsContext(input)).toBe('');
    const cfg = defaultSettings().engine;
    const ctx = await buildContext(
      input,
      'Hello',
      { ...cfg, features: { ...cfg.features, boundaries: false } },
      undefined,
      repository,
    );
    expect(ctx.blocks.some((b) => b.name === 'Batas kenyamanan')).toBe(false);
  });
  test('reopening storage preserves independent session identity and drafts', async () => {
    const s = await createSession('Persist', profile, undefined, repository);
    await repository.put('sessions', { ...s, draft: 'Pending idea', lastActivity: now() });
    const before = (await repository.forSession('session_profiles', s.id))[0];
    await repository.put('session_profiles', { ...before, data: { ...profile, name: 'Different' } });
    await repository.driver.close();
    expect((await repository.get('sessions', s.id))?.draft).toBe('Pending idea');
    expect((await repository.forSession('session_profiles', s.id))[0].data.name).toBe('Different');
  });
});

test('character save synchronizes explicit knowledge and safe removal cleans scoped dependents', async () => {
  const { saveCharacter, removeCharacter } = await import('../../src/characters/service');
  const s = await createSession('Cast', profile, undefined, repository);
  const c = schemas.characters.parse({
    ...stamp(),
    sessionId: s.id,
    name: 'Mira',
    knowledge: 'Knows the harbor',
    goals: 'Find a map',
  });
  await saveCharacter(c, repository);
  const state = (await repository.forSession('npc_states', s.id))[0];
  expect(state.knownFacts[0].fact).toBe('Knows the harbor');
  await saveCharacter({ ...c, knowledge: 'Knows the tower', goals: 'Guard the tower' }, repository);
  expect((await repository.forSession('npc_states', s.id))[0].knownFacts.map((f) => f.fact)).toEqual([
    'Knows the tower',
  ]);
  await removeCharacter(c, repository);
  expect(await repository.forSession('npc_states', s.id)).toHaveLength(0);
  expect((await repository.get('sessions', s.id))?.characterIds).toHaveLength(0);
});

test('session package remaps nested item IDs and rejects duplicate nested identity before writes', async () => {
  const s = await createSession('Nested IDs', profile, undefined, repository);
  await repository.put('sessions', {
    ...s,
    threads: [{ id: 'thread-one', title: 'Find the map', resolved: false }],
    resources: [{ id: 'resource-one', name: 'Coins', quantity: 3 }],
  });
  const pack = await makeSessionPackage(s.id, repository);
  const imported = await importPackage(pack, false, repository);
  const copy = (await repository.get('sessions', imported.sessionIds[0]))!;
  expect(copy.threads[0].id).not.toBe('thread-one');
  expect(copy.resources[0].id).not.toBe('resource-one');
  expect(copy.resources[0].quantity).toBe(3);
  pack.records.sessions![0].threads[0].id = s.id;
  expect(() => validatePackage(JSON.stringify(pack))).toThrow('duplikat');
});
test('story relationship and engine presets create ID-linked scoped relations, invalid names rejected', async () => {
  const story = structuredClone(BUILTIN_STORIES[0]);
  story.data.relationships = [
    {
      fromName: story.data.characters[0].name,
      toName: 'player',
      trust: 15,
      affinity: -3,
      label: 'Wary ally',
    },
  ];
  story.data.enginePreset = { contextBudget: 9000, loreLimit: 25000 };
  const s = await createSession('Preset', profile, story, repository);
  const relations = await repository.forSession('relationships', s.id);
  expect(relations).toHaveLength(1);
  expect(relations[0]).toMatchObject({ fromId: s.characterIds[0], toId: 'player', trust: 15, affinity: -3 });
  expect(s.engineOverrides?.contextBudget).toBe(9000);
  story.data.relationships[0].fromName = 'No such person';
  await expect(createSession('Invalid preset', profile, story, repository)).rejects.toThrow();
});

test('full restores still copy scoped AI-config identities and reject cross-session evidence', async () => {
  const a = await createSession('A', profile, undefined, repository);
  const b = await createSession('B', profile, BUILTIN_STORIES[0], repository);
  const ai = { ...stamp(), sessionId: a.id, engine: defaultSettings().engine };
  await repository.put('ai_configs', ai);
  const pack = await makeFullPackage(repository);
  const copies = await importPackage(pack, true, repository);
  const index = pack.records.sessions!.findIndex((s) => s.id === a.id);
  const configs = await repository.forSession('ai_configs', copies.sessionIds[index]);
  expect(configs).toHaveLength(1);
  expect(configs[0].id).not.toBe(ai.id);
  expect(await repository.forSession('ai_configs', a.id)).toHaveLength(1);
  const characterId = (await repository.forSession('characters', b.id))[0].id;
  const foreignMessageId = (await repository.forSession('messages', b.id))[0].id;
  pack.records.relationships = [
    schemas.relationships.parse({
      ...stamp(),
      sessionId: b.id,
      fromId: characterId,
      toId: 'player',
      trust: 0,
      affinity: 0,
      label: 'Known',
      evidence: [a.id],
    }),
  ];
  expect(() => validatePackage(JSON.stringify(pack))).toThrow('lintas');
  const memory = schemas.long_memories.parse({
    ...stamp(),
    sessionId: a.id,
    layer: 'long',
    content: 'Test',
    sourceType: 'observation',
    confidence: 1,
  });
  delete pack.records.relationships;
  pack.records.long_memories = [memory];
  pack.records.memory_versions = [
    schemas.memory_versions.parse({
      ...stamp(),
      sessionId: a.id,
      memoryId: memory.id,
      layer: 'long',
      before: { ...memory, sourceMessageIds: [foreignMessageId] },
      after: memory,
      reason: 'test',
      provider: 'manual',
      changeType: 'update',
    }),
  ];
  expect(() => validatePackage(JSON.stringify(pack))).toThrow('lintas');
});
