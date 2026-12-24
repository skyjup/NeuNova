import { repo, type Repository } from './repositories/repository';
/** Keep manual/deletion history; bound automatic maintenance history. Never delete memory contents. */
export async function pruneVersions(sessionId: string, repository: Repository = repo) {
  const settings = await repository.get('app_settings', 'settings');
  const session = await repository.get('sessions', sessionId);
  const cap = session?.engineOverrides?.versionRetention ?? settings?.engine.versionRetention ?? 100;
  const versions = (await repository.forSession('memory_versions', sessionId))
    .filter((v) => v.provider !== 'manual')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const removed = new Set(versions.slice(cap).map((v) => v.id));
  const logs = (await repository.forSession('memory_logs', sessionId)).filter((l) =>
    removed.has(l.versionId),
  );
  const lore = (await repository.forSession('lore_versions', sessionId))
    .filter((v) => v.reason !== 'Sebelum penghapusan')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(cap);
  await repository.transaction([
    ...versions
      .filter((v) => removed.has(v.id))
      .map((v) => ({ type: 'delete' as const, table: 'memory_versions' as const, id: v.id })),
    ...logs.map((v) => ({ type: 'delete' as const, table: 'memory_logs' as const, id: v.id })),
    ...lore.map((v) => ({ type: 'delete' as const, table: 'lore_versions' as const, id: v.id })),
  ]);
}
