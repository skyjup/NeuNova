import { LORE_WRITE_LOCK } from '../lore/engine';
import { clearDraftJournal } from './draft-journal';
import { remapReferences } from '../core/remap';
import { vault } from '../core/security/vault';
import { repo, putOp, type Repository } from '../database/repositories/repository';
import {
  SESSION_TABLES,
  schemas,
  stamp,
  uid,
  now,
  type Profile,
  type Session,
  type Story,
  type TableName,
} from '../types/domain';
import type { Operation } from '../database/driver';
export type DuplicateMode = 'all' | 'lore' | 'configuration' | 'no-history' | 'no-memories';
export async function createSession(
  title: string,
  profile: Profile,
  story?: Story,
  repository = repo,
): Promise<Session> {
  if (story && story.data.lore.reduce((n, e) => n + e.content.length, story.data.rules.length) > 54000)
    throw new Error('Lore cerita melebihi kapasitas.');
  const session = schemas.sessions.parse({
    ...stamp(),
    title: title.trim() || story?.data.title || 'Cerita tanpa judul',
    status: 'active',
    lastActivity: now(),
    description: story?.data.description ?? '',
    genre: story?.data.genre ?? 'Original',
    cover: story?.data.cover ?? '/assets/aetherfall.jpg',
    engineOverrides: story?.data.enginePreset,
  });
  const characters = (story?.data.characters ?? []).map((c) => ({ ...stamp(), ...c, sessionId: session.id }));
  session.characterIds = characters.map((c) => c.id);
  const ops = [
    putOp('sessions', session),
    putOp('session_profiles', {
      ...stamp(),
      sessionId: session.id,
      data: structuredClone(profile),
      useGlobal: false,
    }),
    ...characters.map((c) => putOp('characters', c)),
    ...(story?.data.lore ?? []).map((l) =>
      putOp('lore_entries', { ...stamp(), ...l, sessionId: session.id }),
    ),
    putOp('world_states', {
      ...stamp(),
      id: `world-${session.id}`,
      sessionId: session.id,
      minute: 1080,
      day: 1,
      location: story?.data.title ?? 'Lokasi awal',
      environment: story?.data.setting ?? 'Belum ditetapkan.',
      conditions: [],
      lastTickAt: now(),
      paused: false,
    }),
    ...characters.map((c) =>
      putOp('npc_states', {
        ...stamp(),
        sessionId: session.id,
        characterId: c.id,
        location: story?.data.title ?? 'Lokasi awal',
        activity: 'Menjalani rutinitas',
        emotion: 'netral',
        knownFacts: c.knowledge ? [{ fact: c.knowledge, source: 'character-profile', learnedAt: now() }] : [],
        goal: c.goals,
        traits: { curiosity: 0.3, trust: 0 },
      }),
    ),
  ];
  for (const relation of story?.data.relationships ?? []) {
    const from = characters.find((c) => c.name === relation.fromName);
    const to = characters.find((c) => c.name === relation.toName);
    if (!from || (!to && relation.toName !== 'player'))
      throw new Error('Preset hubungan merujuk karakter yang tidak ada di paket.');
    ops.push(
      putOp('relationships', {
        ...stamp(),
        sessionId: session.id,
        fromId: from.id,
        toId: to?.id ?? 'player',
        trust: relation.trust,
        affinity: relation.affinity,
        label: relation.label,
        evidence: [],
      }),
    );
  }
  if (story?.data.opening)
    ops.push(
      putOp(
        'messages',
        schemas.messages.parse({
          ...stamp(),
          sessionId: session.id,
          role: 'assistant',
          content: story.data.opening,
          status: 'complete',
          reviews: ['Pembuka dari template lokal; bukan respons AI.'],
        }),
      ),
    );
  for (const [order, name] of [
    'Core Instructions',
    'World Setting',
    'Characters',
    'Locations',
    'Relationships',
    'History',
    'Timeline',
    'Factions',
    'Events',
    'Special Rules',
  ].entries())
    ops.push(putOp('lore_categories', { ...stamp(), sessionId: session.id, name, order }));
  if (story?.data.rules)
    ops.push(
      putOp(
        'lore_entries',
        schemas.lore_entries.parse({
          ...stamp(),
          sessionId: session.id,
          title: 'Aturan cerita',
          category: 'Special Rules',
          content: story.data.rules,
          mandatory: true,
        }),
      ),
    );
  await repository.transaction(ops);
  return session;
}
export async function updateSession(sessionId: string, patch: Partial<Session>, repository = repo) {
  return repository.locked(`session:${sessionId}`, async () => {
    const session = await repository.get('sessions', sessionId);
    if (!session) throw new Error('Sesi tidak ditemukan.');
    const next = { ...session, ...patch, id: session.id, createdAt: session.createdAt, updatedAt: now() };
    await repository.put('sessions', next);
    return next;
  });
}
export async function deleteSession(sessionId: string, repository = repo) {
  await repository.locked(LORE_WRITE_LOCK, () =>
    repository.locked(`session:${sessionId}`, async () => {
      const ops: Operation[] = [];
      for (const table of SESSION_TABLES)
        for (const value of await repository.forSession(table, sessionId))
          ops.push({ type: 'delete', table, id: value.id });
      ops.push({ type: 'delete', table: 'sessions', id: sessionId });
      await repository.transaction(ops);
    }),
  );
  clearDraftJournal(sessionId);
  if (repository === repo)
    for (const provider of ['gemini', 'openrouter', 'groq'] as const)
      await vault.set(provider, '', sessionId);
}
export async function duplicateSession(
  sessionId: string,
  mode: DuplicateMode = 'all',
  repository: Repository = repo,
) {
  const original = await repository.get('sessions', sessionId);
  if (!original) throw new Error('Sesi tidak ditemukan.');
  const next = {
    ...structuredClone(original),
    ...stamp(),
    title: `${original.title.slice(0, 108)} · salinan`,
    lastActivity: now(),
    status: 'active' as const,
    draft: '',
    parentId: original.id,
  };
  const skip: TableName[] = ['token_usage', 'request_logs', 'task_queue', 'backups'];
  if (mode === 'configuration')
    skip.push(
      'messages',
      'lore_entries',
      'lore_categories',
      'lore_versions',
      'long_memories',
      'short_memories',
      'memory_versions',
      'memory_logs',
      'world_events',
    );
  if (mode === 'lore')
    skip.push(
      'characters',
      'character_traits',
      'relationships',
      'messages',
      'long_memories',
      'short_memories',
      'memory_versions',
      'memory_logs',
      'npc_states',
      'npc_schedules',
      'world_events',
    );
  if (mode === 'no-history') skip.push('messages');
  if (mode === 'no-memories') skip.push('long_memories', 'short_memories', 'memory_versions', 'memory_logs');
  const map = new Map<string, string>([[sessionId, next.id]]);
  const records: { table: TableName; value: unknown }[] = [];
  for (const table of SESSION_TABLES.filter((t) => !skip.includes(t)))
    for (const value of await repository.forSession(table, sessionId)) {
      map.set(value.id, uid());
      records.push({ table, value });
    }
  if (skip.includes('messages')) next.completedRounds = 0;
  next.threads = next.threads.map((t) => ({ ...t, id: uid() }));
  next.resources = next.resources.map((r) => ({ ...r, id: uid() }));
  next.continuityEpoch = 0;
  next.characterIds = mode === 'lore' ? [] : next.characterIds.map((id) => map.get(id) ?? id);
  const ops: Operation[] = [
    putOp('sessions', next),
    ...records.map(({ table, value }) => ({
      type: 'put' as const,
      table,
      value: schemas[table].parse(remapReferences(value, map)),
    })),
  ];
  // A duplicated/checkpoint-independent copy must never join a live lore group implicitly.
  for (const op of ops)
    if (op.type === 'put' && op.table === 'lore_entries' && 'linkId' in op.value) delete op.value.linkId;
  if (skip.includes('messages'))
    for (const op of ops)
      if (op.type === 'put') {
        const v = op.value;
        if ('sourceMessageIds' in v) {
          v.sourceMessageIds = [];
          if ('confidence' in v) {
            v.confidence = Math.min(0.4, v.confidence);
            if (v.status !== 'archived') v.status = 'uncertain';
          }
        }
        if ('evidence' in v) v.evidence = [];
        if ('sourceMessageId' in v) delete v.sourceMessageId;
        if ('before' in v)
          for (const snapshot of [v.before, v.after])
            if (snapshot) {
              snapshot.sourceMessageIds = [];
              if (snapshot.status !== 'archived') snapshot.status = 'uncertain';
            }
      }
  await repository.transaction(ops);
  return next;
}
export async function saveDraft(sessionId: string, draft: string) {
  await updateSession(sessionId, { draft });
}
