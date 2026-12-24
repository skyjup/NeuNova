import { pruneVersions } from '../database/retention';
import { z } from 'zod';
import { repo, putOp, type Repository } from '../database/repositories/repository';
import { now, stamp, schemas, type Memory, type Provider, type EngineConfig } from '../types/domain';
import type { Operation } from '../database/driver';
export const MemoryProposalSchema = z.object({
  changes: z
    .array(
      z.object({
        action: z.enum(['add', 'update', 'archive']),
        memoryId: z.string().optional(),
        content: z.string().min(1).max(3000),
        category: z.string().max(80).default('fact'),
        confidence: z.number().min(0).max(1),
        sourceType: z.enum(['confirmed', 'belief', 'player', 'observation', 'interpretation']),
        sourceMessageIds: z.array(z.string()).min(1).max(30),
        reason: z.string().min(1).max(1000),
      }),
    )
    .max(25),
});
export type MemoryProposal = z.infer<typeof MemoryProposalSchema>;
export function dueMaintenance(
  round: number,
  config: Pick<EngineConfig, 'longCadence' | 'shortCadence'>,
): ('long-memory' | 'short-memory')[] {
  if (round < 1) return [];
  const tasks: ('long-memory' | 'short-memory')[] = [];
  if (round % config.longCadence === 0) tasks.push('long-memory');
  if (round % config.shortCadence === 0) tasks.push('short-memory');
  return tasks;
}
export const normalizeMemory = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function likelyContradiction(a: string, b: string) {
  const words = (s: string) =>
    new Set(
      normalizeMemory(s)
        .split(' ')
        .filter((w) => !['tidak', 'bukan', 'not', 'never', 'no', 'is', 'adalah'].includes(w)),
    );
  const x = words(a),
    y = words(b);
  const overlap = [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size));
  const negation = /\b(tidak|bukan|not|never|no)\b/i;
  return overlap > 0.7 && negation.test(a) !== negation.test(b);
}
function changeOperations(
  before: Memory | null,
  after: Memory,
  reason: string,
  provider: Provider | 'manual',
  changeType: 'add' | 'update' | 'archive' | 'restore' | 'expire',
): Operation[] {
  const version = {
    ...stamp(),
    sessionId: after.sessionId,
    memoryId: after.id,
    layer: after.layer,
    before,
    after,
    reason,
    provider,
    changeType,
  };
  return [
    putOp(after.layer === 'long' ? 'long_memories' : 'short_memories', after),
    putOp('memory_versions', version),
    putOp('memory_logs', {
      ...stamp(),
      sessionId: after.sessionId,
      memoryId: after.id,
      versionId: version.id,
      changeType,
      reason,
    }),
  ];
}
export async function editMemory(memory: Memory, reason: string, repository = repo) {
  const table = memory.layer === 'long' ? 'long_memories' : 'short_memories';
  await repository.locked(`memory:${memory.sessionId}`, async () => {
    const existing = await repository.get(table, memory.id, memory.sessionId);
    const active = (await repository.forSession(table, memory.sessionId)).filter(
      (m) => m.status !== 'archived',
    );
    const settings = await repository.get('app_settings', 'settings');
    const session = await repository.get('sessions', memory.sessionId);
    const engine = { ...settings?.engine, ...session?.engineOverrides };
    const cap = memory.layer === 'long' ? (engine.longCapacity ?? 20) : (engine.shortCapacity ?? 5);
    if (memory.status !== 'archived' && (!existing || existing.status === 'archived') && active.length >= cap)
      throw new Error(
        `Kapasitas memori ${cap} paragraf tercapai. Arsipkan atau gabungkan memori terlebih dahulu.`,
      );
    const renewed =
      !!existing &&
      memory.layer === 'short' &&
      memory.status !== 'archived' &&
      !!memory.expiresAt &&
      memory.expiresAt <= now();
    const next = {
      ...memory,
      ...(renewed ? { expiresAt: new Date(Date.now() + 86400000 * 7).toISOString() } : {}),
      version: (existing?.version ?? 0) + 1,
      updatedAt: now(),
    };
    await repository.transaction(
      changeOperations(
        existing ?? null,
        next,
        reason + (renewed ? ' · Masa berlaku memori pendek diperbarui selama 7 hari.' : ''),
        'manual',
        existing ? (memory.status === 'archived' ? 'archive' : 'update') : 'add',
      ),
    );
  });
}
export async function restoreMemory(versionId: string, sessionId: string, repository = repo) {
  const version = await repository.get('memory_versions', versionId, sessionId);
  if (!version) throw new Error('Versi tidak ditemukan.');
  const target =
    version.before ?? (version.after ? { ...version.after, status: 'archived' as const } : undefined);
  if (!target) throw new Error('Tidak ada versi yang dapat dipulihkan.');
  await editMemory(target, `Pulihkan versi sebelum ${version.createdAt}`, repository);
}
export async function applyProposals(
  sessionId: string,
  layer: 'long' | 'short',
  raw: unknown,
  validSources: Set<string>,
  capacity: number,
  repository: Repository = repo,
) {
  const proposal = MemoryProposalSchema.parse(raw);
  capacity = Math.max(1, Math.min(capacity, layer === 'long' ? 20 : 5));
  return repository.locked(`memory:${sessionId}`, async () => {
    const table = layer === 'long' ? 'long_memories' : 'short_memories';
    const existing = await repository.forSession(table, sessionId);
    const working = new Map(existing.map((m) => [m.id, m]));
    const ops: Operation[] = [];
    const rejected: string[] = [];
    for (const change of proposal.changes) {
      if (change.sourceMessageIds.some((id) => !validSources.has(id))) {
        rejected.push('Referensi pesan tidak valid.');
        continue;
      }
      // A malformed 'add' must never alias an existing record or bypass protection/capacity.
      if (change.action === 'add' && change.memoryId !== undefined) {
        rejected.push('Operasi tambah tidak boleh menyertakan ID memori lama.');
        continue;
      }
      const before = change.memoryId ? working.get(change.memoryId) : undefined;
      if (change.action !== 'add' && (!before || before.protected)) {
        rejected.push('Memori terlindungi atau tidak ditemukan.');
        continue;
      }
      const duplicate = [...working.values()].find(
        (m) =>
          m.status !== 'archived' &&
          m.id !== before?.id &&
          normalizeMemory(m.content) === normalizeMemory(change.content),
      );
      if (duplicate) {
        rejected.push('Duplikat diabaikan.');
        continue;
      }
      const active = [...working.values()].filter((m) => m.status !== 'archived');
      if (
        change.action !== 'archive' &&
        (!before || before.status === 'archived') &&
        active.length >= capacity
      ) {
        rejected.push('Kapasitas tercapai; diperlukan konsolidasi.');
        continue;
      }
      const contradiction = active.some(
        (m) => m.id !== before?.id && likelyContradiction(m.content, change.content),
      );
      if (layer === 'long' && change.action === 'archive' && change.confidence < 0.9) {
        rejected.push('Pengarsipan jangka panjang tidak cukup pasti.');
        continue;
      }
      const memory = schemas.long_memories.parse({
        ...(before ?? stamp()),
        sessionId,
        layer,
        content: change.content,
        category: change.category,
        sourceMessageIds: change.sourceMessageIds,
        sourceType: change.sourceType,
        confidence: contradiction ? Math.min(0.5, change.confidence) : change.confidence,
        status:
          change.action === 'archive'
            ? 'archived'
            : contradiction || change.confidence < 0.65
              ? 'uncertain'
              : 'active',
        version: (before?.version ?? 0) + 1,
        updatedAt: now(),
        ...(layer === 'short' ? { expiresAt: new Date(Date.now() + 86400000 * 7).toISOString() } : {}),
      });
      working.set(memory.id, memory);
      ops.push(
        ...changeOperations(
          before ?? null,
          memory,
          change.reason + (contradiction ? ' · Potensi kontradiksi, disimpan sebagai ketidakpastian.' : ''),
          layer === 'long' ? 'openrouter' : 'groq',
          change.action === 'add' ? 'add' : change.action === 'archive' ? 'archive' : 'update',
        ),
      );
    }
    await repository.transaction(ops);
    await pruneVersions(sessionId, repository);
    return { applied: ops.length / 3, rejected };
  });
}
export async function expireShortMemories(sessionId: string, repository = repo) {
  await repository.locked(`memory:${sessionId}`, async () => {
    const expired = (await repository.forSession('short_memories', sessionId)).filter(
      (m) => m.status !== 'archived' && !m.protected && m.expiresAt && m.expiresAt < now(),
    );
    await repository.transaction(
      expired.flatMap((m) =>
        changeOperations(
          m,
          { ...m, status: 'archived', version: m.version + 1, updatedAt: now() },
          'Masa berlaku memori sementara berakhir.',
          'groq',
          'expire',
        ),
      ),
    );
    await pruneVersions(sessionId, repository);
  });
}
