import { repo, putOp, type Repository } from '../database/repositories/repository';
import { now, stamp, type Entity, type EngineConfig } from '../types/domain';
import { rollDie } from '../ai/features/narrative';
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function scheduleAt(schedule: Entity<'npc_schedules'>['entries'], minute: number) {
  const time = minute % 1440;
  return schedule.find((e) =>
    e.start <= e.end ? time >= e.start && time < e.end : time >= e.start || time < e.end,
  );
}
export function npcKnows(npc: Entity<'npc_states'>, fact: string) {
  return npc.knownFacts.some((f) => f.fact.toLowerCase() === fact.toLowerCase());
}
export async function advanceWorld(
  sessionId: string,
  minutes: number,
  config: EngineConfig,
  repository: Repository = repo,
) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 360)
    throw new Error('Tick dunia harus antara 1 dan 360 menit.');
  return repository.locked(`world:${sessionId}`, async () => {
    const world = (await repository.forSession('world_states', sessionId))[0];
    if (!world || world.paused) return;
    const total = world.minute + minutes;
    const npcs = await repository.forSession('npc_states', sessionId);
    const schedules = await repository.forSession('npc_schedules', sessionId);
    const events = (await repository.forSession('world_events', sessionId)).filter(
      (e) => e.state === 'pending' && e.dueMinute <= total,
    );
    const states = new Map(npcs.map((n) => [n.characterId, structuredClone(n)]));
    if (config.features.autonomy)
      for (const npc of states.values()) {
        const routine = scheduleAt(
          schedules.find((s) => s.characterId === npc.characterId)?.entries ?? [],
          total,
        );
        if (routine) {
          npc.location = routine.location;
          npc.activity = routine.activity;
        }
        // Modest deterministic emotional decay, not AI-invented private psychology.
        npc.traits = Object.fromEntries(
          Object.entries(npc.traits).map(([k, v]) => [k, k === 'stress' ? v * 0.96 : v]),
        );
        npc.updatedAt = now();
      }
    const conditions = [...world.conditions];
    for (const event of events)
      for (const effect of event.effects) {
        if (effect.condition && !conditions.includes(effect.condition)) conditions.push(effect.condition);
        const npc = effect.characterId ? states.get(effect.characterId) : undefined;
        if (npc) {
          if (effect.location) npc.location = effect.location;
          if (effect.activity) npc.activity = effect.activity;
        }
      }
    await repository.transaction([
      putOp('world_states', {
        ...world,
        minute: total,
        day: 1 + Math.floor(total / 1440),
        conditions: conditions.slice(-100),
        lastTickAt: now(),
        updatedAt: now(),
      }),
      ...[...states.values()].map((n) => putOp('npc_states', n)),
      ...events.map((e) => putOp('world_events', { ...e, state: 'occurred' as const, updatedAt: now() })),
    ]);
  });
}
export async function catchUpWorld(sessionId: string, config: EngineConfig) {
  const world = (await repo.forSession('world_states', sessionId))[0];
  if (!world || world.paused) return;
  const minutes = Math.min(360, Math.floor((Date.now() - new Date(world.lastTickAt).getTime()) / 60000));
  if (minutes >= 1) await advanceWorld(sessionId, minutes, config);
}
export async function learnFact(npcId: string, sessionId: string, fact: string, source: string) {
  const npc = await repo.get('npc_states', npcId, sessionId);
  if (!npc || npcKnows(npc, fact)) return;
  await repo.put('npc_states', {
    ...npc,
    updatedAt: now(),
    knownFacts: [...npc.knownFacts.slice(-299), { fact, source, learnedAt: now() }],
  });
}
export async function relationshipSignal(
  sessionId: string,
  fromId: string,
  toId: string,
  trust: number,
  affinity: number,
  evidence: string,
  repository = repo,
) {
  const characters = await repository.forSession('characters', sessionId);
  if (
    !characters.some((c) => c.id === fromId) ||
    (!characters.some((c) => c.id === toId) && toId !== 'player')
  )
    throw new Error('Relasi merujuk karakter di luar sesi.');
  const before = (await repository.forSession('relationships', sessionId)).find(
    (r) => r.fromId === fromId && r.toId === toId,
  );
  if (before?.evidence.includes(evidence)) return;
  const relationship: Entity<'relationships'> = {
    ...(before ?? stamp()),
    sessionId,
    fromId,
    toId,
    trust: clamp((before?.trust ?? 0) + clamp(trust, -5, 5), -100, 100),
    affinity: clamp((before?.affinity ?? 0) + clamp(affinity, -5, 5), -100, 100),
    label: before?.label ?? 'Berkembang',
    evidence: [...(before?.evidence ?? []).slice(-99), evidence],
    updatedAt: now(),
  };
  await repository.put('relationships', relationship);
}
export async function storyRoll(sessionId: string, sides: number, label: string, threshold?: number) {
  const session = await repo.get('sessions', sessionId);
  if (!session) throw new Error('Sesi tidak ditemukan.');
  const result = rollDie(sides, threshold);
  const world = (await repo.forSession('world_states', sessionId))[0];
  await repo.put('world_events', {
    ...stamp(),
    sessionId,
    title: `D${sides}: ${result.result} · ${label}`,
    description: `Hasil dadu lokal kriptografis. ${threshold ? `Ambang ${threshold}: ${result.success ? 'berhasil' : 'belum berhasil'}.` : ''} Hasil ini tidak menentukan tindakan pemain.`,
    dueMinute: world?.minute ?? 0,
    state: 'occurred',
    effects: [],
  });
  return result;
}
export async function changeResource(
  sessionId: string,
  name: string,
  delta: number,
  repository: Repository = repo,
) {
  if (!name.trim() || name.trim().length > 80 || !Number.isFinite(delta))
    throw new Error('Nama atau jumlah tidak valid.');
  await repository.locked(`session:${sessionId}`, async () => {
    const session = await repository.get('sessions', sessionId);
    if (!session) throw new Error('Sesi tidak ditemukan.');
    const before = session.resources.find((r) => r.name.toLowerCase() === name.trim().toLowerCase());
    const quantity = (before?.quantity ?? 0) + delta;
    if (quantity < 0 || !Number.isFinite(quantity))
      throw new Error('Jumlah inventaris tidak boleh negatif atau tak hingga.');
    const resource = { id: before?.id ?? stamp().id, name: name.trim(), quantity };
    const world = (await repository.forSession('world_states', sessionId))[0];
    await repository.transaction([
      putOp('sessions', {
        ...session,
        resources: [...session.resources.filter((r) => r.id !== resource.id), resource],
        updatedAt: now(),
      }),
      putOp('world_events', {
        ...stamp(),
        sessionId,
        title: `Inventaris · ${resource.name}`,
        description: `Perubahan manual: ${delta >= 0 ? '+' : ''}${delta}. Total: ${quantity}.`,
        dueMinute: world?.minute ?? 0,
        state: 'occurred',
        effects: [],
      }),
    ]);
  });
}
