import { pruneVersions } from '../database/retention';
import { repo, putOp, type Repository } from '../database/repositories/repository';
import { now, stamp, type LoreEntry } from '../types/domain';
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
export async function saveLore(entry: LoreEntry, limit = 54000, repository: Repository = repo) {
  return repository.locked(`lore:${entry.sessionId}`, async () => {
    const all = await repository.forSession('lore_entries', entry.sessionId);
    const total =
      all.filter((e) => e.id !== entry.id).reduce((sum, e) => sum + e.content.length, 0) +
      entry.content.length;
    if (total > limit) throw new Error(`Lore melebihi kapasitas ${limit.toLocaleString()} karakter.`);
    const previous = all.find((e) => e.id === entry.id);
    if (
      previous &&
      previous.content === entry.content &&
      previous.title === entry.title &&
      previous.category === entry.category &&
      previous.mandatory === entry.mandatory &&
      JSON.stringify(previous.keywords) === JSON.stringify(entry.keywords)
    )
      return;
    const next = { ...entry, version: (previous?.version ?? 0) + 1, updatedAt: now() };
    await repository.transaction([
      ...(previous
        ? [
            putOp('lore_versions', {
              ...stamp(),
              sessionId: entry.sessionId,
              entryId: entry.id,
              title: previous.title,
              category: previous.category,
              content: previous.content,
              mandatory: previous.mandatory,
              keywords: previous.keywords,
              version: previous.version,
              reason: 'Sebelum penyuntingan',
            }),
          ]
        : []),
      putOp('lore_entries', next),
    ]);
    await pruneVersions(entry.sessionId, repository);
  });
}
export async function removeLore(entry: LoreEntry, repository = repo) {
  await repository.locked(`lore:${entry.sessionId}`, () =>
    repository.transaction([
      putOp('lore_versions', {
        ...stamp(),
        sessionId: entry.sessionId,
        entryId: entry.id,
        title: entry.title,
        category: entry.category,
        content: entry.content,
        mandatory: entry.mandatory,
        keywords: entry.keywords,
        version: entry.version,
        reason: 'Sebelum penghapusan',
      }),
      { type: 'delete', table: 'lore_entries', id: entry.id },
    ]),
  );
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
