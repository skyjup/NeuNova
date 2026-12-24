import { pruneVersions } from '../database/retention';
import { repo, putOp, type Repository } from '../database/repositories/repository';
import { now, stamp, uid, schemas, type LoreEntry } from '../types/domain';
export const words = (value: string) =>
  new Set(
    value
      .toLocaleLowerCase()
      .normalize('NFKC')
      .match(/[\p{L}\p{N}]{3,}/gu) ?? [],
  );
export function relevance(content: string, query: string) {
  const terms = words(query);
  const body = words(content);
  let score = 0;
  for (const word of terms) if (body.has(word)) score += word.length > 6 ? 2 : 1;
  return score / Math.sqrt(Math.max(1, body.size));
}
export function retrieveLore(entries: LoreEntry[], query: string, maxCharacters: number) {
  const sorted = entries
    .map((entry) => ({
      entry,
      score: relevance(`${entry.title} ${entry.keywords.join(' ')} ${entry.content}`, query),
    }))
    .sort((a, b) => Number(b.entry.mandatory) - Number(a.entry.mandatory) || b.score - a.score);
  const selected: LoreEntry[] = [];
  let used = 0;
  const seen = new Set<string>();
  for (const { entry, score } of sorted) {
    const normalized = entry.content.trim().toLowerCase();
    if (seen.has(normalized)) continue;
    if (!entry.mandatory && (score <= 0 || used + entry.content.length > maxCharacters)) continue;
    selected.push(entry);
    used += entry.content.length;
    seen.add(normalized);
  }
  return {
    entries: selected,
    characters: used,
    overflow: used > maxCharacters,
    references: selected.map((e) => ({ id: e.id, version: e.version, title: e.title })),
  };
}
/** All lore writes (including linked peers) use one cross-tab lock and one database transaction. */
export const LORE_WRITE_LOCK = 'lore-write';
export class LoreConflictError extends Error {
  constructor(
    message: string,
    readonly latest?: LoreEntry,
  ) {
    super(message);
    this.name = 'LoreConflictError';
  }
}
export const loreFields = (
  e: Pick<LoreEntry, 'title' | 'category' | 'content' | 'mandatory' | 'keywords'>,
) => ({
  title: e.title,
  category: e.category,
  content: e.content,
  mandatory: e.mandatory,
  keywords: [...e.keywords],
});
const sameContent = (a: LoreEntry, b: LoreEntry) =>
  JSON.stringify(loreFields(a)) === JSON.stringify(loreFields(b));
const revision = (before: LoreEntry, reason: string) =>
  putOp('lore_versions', {
    ...stamp(),
    sessionId: before.sessionId,
    entryId: before.id,
    ...loreFields(before),
    version: before.version,
    reason,
  });
async function members(linkId: string, repository: Repository) {
  const sessions = await repository.all('sessions');
  return (
    await Promise.all(
      sessions.map(async (session) =>
        (await repository.forSession('lore_entries', session.id))
          .filter((e) => e.linkId === linkId)
          .map((entry) => ({ entry, session })),
      ),
    )
  ).flat();
}
export async function loreLinkMembers(entryId: string, sessionId: string, repository: Repository = repo) {
  const entry = await repository.get('lore_entries', entryId, sessionId);
  return entry?.linkId ? members(entry.linkId, repository) : [];
}
async function checkCapacity(
  changes: LoreEntry[],
  requested: number | undefined,
  owner: string,
  repository: Repository,
) {
  const settings = await repository.get('app_settings', 'settings');
  for (const sessionId of new Set(changes.map((e) => e.sessionId))) {
    const session = await repository.get('sessions', sessionId);
    if (!session) throw new Error('Percakapan tujuan tidak ditemukan. Tidak ada lore yang diubah.');
    const limit = Math.min(
      session.engineOverrides?.loreLimit ?? settings?.engine.loreLimit ?? 54000,
      sessionId === owner ? (requested ?? 54000) : 54000,
    );
    const next = changes.filter((e) => e.sessionId === sessionId);
    const ids = new Set(next.map((e) => e.id));
    const total =
      (await repository.forSession('lore_entries', sessionId))
        .filter((e) => !ids.has(e.id))
        .reduce((n, e) => n + e.content.length, 0) + next.reduce((n, e) => n + e.content.length, 0);
    if (total > limit)
      throw new Error(
        `Lore melebihi kapasitas ${limit.toLocaleString()} karakter pada “${session.title}”. Tidak ada bagian yang diubah.`,
      );
  }
}
export async function saveLore(
  input: LoreEntry,
  limit = 54000,
  repository: Repository = repo,
): Promise<LoreEntry> {
  const entry = schemas.lore_entries.parse(input);
  return repository.locked(LORE_WRITE_LOCK, async () => {
    const previous = await repository.get('lore_entries', entry.id, entry.sessionId);
    if (previous && sameContent(previous, entry)) return previous;
    if (previous && entry.version !== previous.version)
      throw new LoreConflictError(
        'Lore diperbarui di tempat lain. Tinjau revisi terbaru atau simpan draf sebagai bagian baru.',
        previous,
      );
    if (!previous) {
      const deleted = (await repository.forSession('lore_versions', entry.sessionId)).some(
        (v) => v.entryId === entry.id,
      );
      if (deleted)
        throw new LoreConflictError(
          'Bagian lore sudah dihapus. Draf tidak akan menghidupkannya kembali otomatis.',
        );
      if (entry.linkId)
        throw new Error('Gunakan tindakan Tautkan lore untuk membuat tautan secara eksplisit.');
    }
    const peers = previous?.linkId ? (await members(previous.linkId, repository)).map((p) => p.entry) : [];
    const targets = peers.length ? peers : [previous ?? entry];
    const changes = targets.map((target) =>
      schemas.lore_entries.parse({
        ...target,
        ...loreFields(entry),
        version: (previous ? target.version : 0) + 1,
        updatedAt: now(),
      }),
    );
    await checkCapacity(changes, limit, entry.sessionId, repository);
    await repository.transaction(
      changes.flatMap((next) => {
        const before = targets.find((t) => t.id === next.id)!;
        return [
          ...(previous
            ? [revision(before, previous.linkId ? 'Sebelum pembaruan lore tertaut' : 'Sebelum penyuntingan')]
            : []),
          putOp('lore_entries', next),
        ];
      }),
    );
    for (const sessionId of new Set(changes.map((e) => e.sessionId)))
      await pruneVersions(sessionId, repository);
    return changes.find((e) => e.id === entry.id)!;
  });
}
/** New peers are explicit local replicas; neither messages nor memories are queried or copied. */
export async function linkLore(input: LoreEntry, targetSessionIds: string[], repository: Repository = repo) {
  return repository.locked(LORE_WRITE_LOCK, async () => {
    const source = await repository.get('lore_entries', input.id, input.sessionId);
    if (!source) throw new LoreConflictError('Bagian lore tidak ditemukan.');
    if (source.version !== input.version)
      throw new LoreConflictError('Lore berubah. Muat revisi terbaru sebelum menautkan.', source);
    const peers = source.linkId ? await members(source.linkId, repository) : [];
    const existing = new Set([source.sessionId, ...peers.map((p) => p.entry.sessionId)]);
    const targets = [...new Set(targetSessionIds)].filter((id) => !existing.has(id));
    if (!targets.length) throw new Error('Pilih setidaknya satu percakapan yang belum tertaut.');
    const linkId = source.linkId ?? uid();
    const sourceNext = { ...source, linkId, version: source.version + 1, updatedAt: now() };
    const copies = targets.map((sessionId) =>
      schemas.lore_entries.parse({ ...stamp(), sessionId, ...loreFields(source), linkId }),
    );
    await checkCapacity([sourceNext, ...copies], undefined, source.sessionId, repository);
    await repository.transaction([
      revision(source, 'Lore ditautkan secara manual ke percakapan pilihan'),
      putOp('lore_entries', sourceNext),
      ...copies.map((e) => putOp('lore_entries', e)),
    ]);
    return { source: sourceNext, added: copies.length };
  });
}
function standalone(entry: LoreEntry): LoreEntry {
  const { linkId: _link, ...local } = entry;
  void _link;
  return { ...local, version: entry.version + 1, updatedAt: now() };
}
export async function unlinkLore(input: LoreEntry, repository: Repository = repo) {
  return repository.locked(LORE_WRITE_LOCK, async () => {
    const entry = await repository.get('lore_entries', input.id, input.sessionId);
    if (!entry) throw new LoreConflictError('Bagian lore tidak ditemukan.');
    if (entry.version !== input.version)
      throw new LoreConflictError('Lore berubah. Muat revisi terbaru sebelum memutus tautan.', entry);
    if (!entry.linkId) return entry;
    const others = (await members(entry.linkId, repository))
      .map((p) => p.entry)
      .filter((e) => e.id !== entry.id);
    const detached = [entry, ...(others.length === 1 ? others : [])];
    const local = detached.map(standalone);
    await repository.transaction(
      detached.flatMap((before, i) => [
        revision(before, 'Tautan diputus; isi lokal dipertahankan'),
        putOp('lore_entries', local[i]),
      ]),
    );
    return local[0];
  });
}
export async function removeLore(input: LoreEntry, repository: Repository = repo) {
  await repository.locked(LORE_WRITE_LOCK, async () => {
    // The editor can be stale. Always archive the latest durable contents, never a stale caller snapshot.
    const entry = await repository.get('lore_entries', input.id, input.sessionId);
    if (!entry) return;
    const others = entry.linkId
      ? (await members(entry.linkId, repository)).map((p) => p.entry).filter((e) => e.id !== entry.id)
      : [];
    await repository.transaction([
      revision(entry, 'Sebelum penghapusan'),
      { type: 'delete', table: 'lore_entries', id: entry.id },
      ...(others.length === 1
        ? [
            revision(others[0], 'Tautan berakhir; bagian percakapan lain dihapus'),
            putOp('lore_entries', standalone(others[0])),
          ]
        : []),
    ]);
  });
}
export async function restoreLore(
  versionId: string,
  sessionId: string,
  limit = 54000,
  repository: Repository = repo,
) {
  return repository.locked(LORE_WRITE_LOCK, async () => {
    const version = await repository.get('lore_versions', versionId, sessionId);
    if (!version) throw new Error('Versi lore tidak ditemukan.');
    if (await repository.get('lore_entries', version.entryId, sessionId))
      throw new Error('Bagian lore sudah aktif.');
    const versions = (await repository.forSession('lore_versions', sessionId)).filter(
      (v) => v.entryId === version.entryId,
    );
    const entry = schemas.lore_entries.parse({
      ...stamp(),
      id: version.entryId,
      sessionId,
      ...loreFields(version),
      version: Math.max(...versions.map((v) => v.version)) + 1,
    });
    await checkCapacity([entry], limit, sessionId, repository);
    await repository.put('lore_entries', entry);
    return entry;
  });
}
export async function importLocalLore(
  values: Pick<LoreEntry, 'title' | 'category' | 'content' | 'mandatory' | 'keywords'>[],
  sessionId: string,
  limit = 54000,
  repository: Repository = repo,
) {
  return repository.locked(LORE_WRITE_LOCK, async () => {
    const entries = values.map((e) =>
      schemas.lore_entries.parse({ ...stamp(), sessionId, ...loreFields(e) }),
    );
    await checkCapacity(entries, limit, sessionId, repository);
    await repository.transaction(entries.map((e) => putOp('lore_entries', e)));
    return entries;
  });
}
export function duplicateLore(entries: LoreEntry[]) {
  const seen = new Map<string, string>();
  return entries.filter((e) => {
    const key = e.content.toLowerCase().replace(/\s+/g, ' ').trim();
    const duplicate = seen.has(key);
    seen.set(key, e.id);
    return duplicate;
  });
}
