import { repo, putOp, type Repository } from '../database/repositories/repository';
import { schemas, now, stamp, type Character } from '../types/domain';
import type { Operation } from '../database/driver';
export async function saveCharacter(input: Character, repository: Repository = repo) {
  const character = schemas.characters.parse({ ...input, updatedAt: now() });
  if (!character.name.trim()) throw new Error('Nama karakter wajib diisi.');
  if (!character.sessionId) {
    await repository.put('characters', character);
    return;
  }
  const sessionId = character.sessionId;
  await repository.locked(`session:${sessionId}`, async () => {
    const session = await repository.get('sessions', sessionId);
    if (!session) throw new Error('Sesi tidak ditemukan.');
    const state = (await repository.forSession('npc_states', sessionId)).find(
      (n) => n.characterId === character.id,
    );
    const facts = [
      ...(state?.knownFacts.filter((f) => f.source !== 'character-profile') ?? []),
      ...(character.knowledge
        ? [{ fact: character.knowledge, source: 'character-profile', learnedAt: now() }]
        : []),
    ].slice(-300);
    await repository.transaction([
      putOp('characters', character),
      putOp('sessions', {
        ...session,
        characterIds: [...new Set([...session.characterIds, character.id])],
        updatedAt: now(),
      }),
      putOp('npc_states', {
        ...(state ?? {
          ...stamp(),
          sessionId,
          characterId: character.id,
          location: 'Belum ditetapkan',
          activity: 'Menjalani rutinitas',
          emotion: 'netral',
          traits: {},
        }),
        knownFacts: facts,
        goal: character.goals,
        updatedAt: now(),
      }),
    ]);
  });
}
export async function removeCharacter(character: Character, repository: Repository = repo) {
  if (!character.sessionId) {
    await repository.remove('characters', character.id);
    return;
  }
  const sessionId = character.sessionId;
  await repository.locked(`session:${sessionId}`, async () => {
    const session = await repository.get('sessions', sessionId);
    if (!session) throw new Error('Sesi tidak ditemukan.');
    const operations: Operation[] = [
      { type: 'delete', table: 'characters', id: character.id },
      putOp('sessions', {
        ...session,
        characterIds: session.characterIds.filter((id) => id !== character.id),
        updatedAt: now(),
      }),
    ];
    for (const table of ['npc_states', 'npc_schedules', 'character_traits'] as const)
      for (const value of await repository.forSession(table, sessionId))
        if (value.characterId === character.id) operations.push({ type: 'delete', table, id: value.id });
    for (const value of await repository.forSession('relationships', sessionId))
      if (value.fromId === character.id || value.toId === character.id)
        operations.push({ type: 'delete', table: 'relationships', id: value.id });
    for (const event of await repository.forSession('world_events', sessionId))
      if (event.effects.some((e) => e.characterId === character.id))
        operations.push(
          putOp('world_events', {
            ...event,
            effects: event.effects.filter((e) => e.characterId !== character.id),
            updatedAt: now(),
          }),
        );
    await repository.transaction(operations);
  });
}
