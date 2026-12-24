import { LORE_WRITE_LOCK, loreFields } from '../lore/engine';
import { downloadText } from '../core/download';
export { downloadText } from '../core/download';
import { remapReferences } from '../core/remap';
import { z } from 'zod';
import { repo, type Repository } from '../database/repositories/repository';
import {
  TABLES,
  SESSION_TABLES,
  schemas,
  stamp,
  now,
  uid,
  type TableName,
  type Entity,
  type Entities,
} from '../types/domain';
import type { Operation } from '../database/driver';
export interface ContentPackage {
  format: 'neunova';
  schemaVersion: 1 | 2;
  appVersion: string;
  kind: 'full' | 'session' | 'character' | 'lore' | 'story';
  exportedAt: string;
  name: string;
  records: Partial<{ [K in TableName]: Entity<K>[] }>;
}
const MAX_BYTES = 25 * 1024 * 1024;
const envelopeSchema = z.object({
  format: z.literal('neunova'),
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  appVersion: z.string().max(40),
  kind: z.enum(['full', 'session', 'character', 'lore', 'story']),
  exportedAt: z.string().datetime(),
  name: z.string().max(160),
  records: z.record(z.string(), z.array(z.unknown()).max(30000)),
});
export function safeImage(value: string, fallback = '/assets/aetherfall.jpg') {
  return /^\/assets\/[a-z0-9_-]+\.(jpg|png|webp)$/i.test(value) ||
    /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value)
    ? value
    : fallback;
}
export function validatePackage(text: string): ContentPackage {
  if (new TextEncoder().encode(text).length > MAX_BYTES)
    throw new Error('Paket terlalu besar. Maksimum 25 MB.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('File bukan JSON yang valid.');
  }
  const envelope = envelopeSchema.parse(parsed);
  const records: Partial<Record<TableName, Entities[TableName][]>> = {};
  let count = 0;
  for (const [key, values] of Object.entries(envelope.records)) {
    if (!TABLES.includes(key as TableName)) throw new Error(`Jenis data tidak dikenal: ${key}`);
    const table = key as TableName;
    count += values.length;
    if (count > 30000) throw new Error('Terlalu banyak rekaman dalam satu paket.');
    records[table] = values.map((value) => schemas[table].parse(value));
    if (new Set(records[table]!.map((v) => v.id)).size !== values.length)
      throw new Error(`ID duplikat pada ${table}.`);
  }
  for (const [table, canonical] of [
    ['app_settings', 'settings'],
    ['profiles', 'me'],
  ] as const) {
    if ((records[table]?.length ?? 0) > 1 || (records[table] ?? []).some((row) => row.id !== canonical))
      throw new Error('Identitas data global tidak valid.');
  }
  const slots = new Set<string>();
  for (const node of (records.node_configs ?? []) as Entity<'node_configs'>[]) {
    const tier = { gemini: 1, openrouter: 2, groq: 3 }[node.provider];
    if (node.id !== `T${tier}-${String(node.slot).padStart(2, '0')}` || slots.has(node.id))
      throw new Error('Identitas logical slot tidak valid.');
    slots.add(node.id);
  }
  const sessionIds = new Set((records.sessions ?? []).map((s) => s.id));
  const recordScopes = new Map<string, string>();
  const identities = new Set<string>();
  for (const [table, values] of Object.entries(records))
    for (const v of values) {
      if (identities.has(v.id)) throw new Error('ID duplikat lintas tabel.');
      identities.add(v.id);
      if ('sessionId' in v && v.sessionId) {
        if (!sessionIds.has(v.sessionId)) throw new Error('Paket memiliki rekaman tanpa sesi induk.');
        recordScopes.set(v.id, v.sessionId);
      } else if (table === 'sessions') recordScopes.set(v.id, v.id);
    }
  const loreGroups = new Map<string, Entity<'lore_entries'>[]>();
  for (const entry of (records.lore_entries ?? []) as Entity<'lore_entries'>[])
    if (entry.linkId) {
      if (envelope.schemaVersion !== 2) throw new Error('Tautan lore memerlukan format paket versi 2.');
      if (identities.has(entry.linkId)) throw new Error('ID grup lore bertabrakan dengan ID rekaman.');
      loreGroups.set(entry.linkId, [...(loreGroups.get(entry.linkId) ?? []), entry]);
    }
  for (const group of loreGroups.values()) {
    if (group.length < 2 || new Set(group.map((e) => e.sessionId)).size !== group.length)
      throw new Error(
        'Grup lore harus lengkap dengan satu bagian per percakapan. Ekspor sesi tunggal sebagai salinan lokal.',
      );
    if (group.some((e) => JSON.stringify(loreFields(e)) !== JSON.stringify(loreFields(group[0]))))
      throw new Error('Isi grup lore tertaut tidak konsisten. Tidak ada data yang diimpor.');
  }
  for (const id of loreGroups.keys()) identities.add(id);
  for (const session of (records.sessions ?? []) as Entity<'sessions'>[])
    for (const item of [...session.threads, ...session.resources]) {
      if (identities.has(item.id)) throw new Error('ID item sesi duplikat.');
      identities.add(item.id);
    }
  const check = (ref: string, scope: string, table?: TableName, required = false) => {
    if (ref === 'player') return;
    if (recordScopes.has(ref) && recordScopes.get(ref) !== scope)
      throw new Error('Referensi lintas sesi ditolak.');
    if (
      required &&
      !(records[table!] ?? []).some((v) => v.id === ref && 'sessionId' in v && v.sessionId === scope)
    )
      throw new Error('Referensi wajib tidak ditemukan.');
  };
  for (const values of Object.values(records))
    for (const v of values)
      if ('sessionId' in v && v.sessionId) {
        if ('characterId' in v) check(v.characterId, v.sessionId, 'characters', true);
        if ('replyTo' in v && v.replyTo) check(v.replyTo, v.sessionId, 'messages', true);
        if ('replacesId' in v && v.replacesId) check(v.replacesId, v.sessionId, 'messages', true);
        if ('fromId' in v) {
          check(v.fromId, v.sessionId, 'characters', true);
          check(v.toId, v.sessionId, 'characters', true);
        }
        if ('memoryId' in v) check(v.memoryId, v.sessionId);
        if ('versionId' in v) check(v.versionId, v.sessionId);
        if ('entryId' in v) check(v.entryId, v.sessionId);
        if ('evidence' in v) v.evidence.forEach((ref) => check(ref, v.sessionId!));
        if ('sourceMessageIds' in v) v.sourceMessageIds.forEach((ref) => check(ref, v.sessionId!));
        if ('sourceMessageId' in v && v.sourceMessageId) check(v.sourceMessageId, v.sessionId);
        if ('effects' in v)
          v.effects.forEach((e) => {
            if (e.characterId) check(e.characterId, v.sessionId, 'characters', true);
          });
        if ('before' in v)
          for (const snapshot of [v.before, v.after]) {
            if (snapshot && (snapshot.sessionId !== v.sessionId || snapshot.id !== v.memoryId))
              throw new Error('Snapshot memori di luar lingkup.');
            snapshot?.sourceMessageIds.forEach((ref) => check(ref, v.sessionId));
          }
      }
  for (const session of records.sessions ?? [])
    if ('characterIds' in session)
      session.characterIds.forEach((ref) => check(ref, session.id, 'characters', true));
  for (const sessionId of sessionIds) {
    for (const table of ['world_states', 'session_profiles'] as const)
      if ((records[table] ?? []).filter((r) => 'sessionId' in r && r.sessionId === sessionId).length > 1)
        throw new Error('Data tunggal sesi terduplikasi.');
    const lore = (records.lore_entries ?? []).filter(
      (v) => 'sessionId' in v && v.sessionId === sessionId,
    ) as Entity<'lore_entries'>[];
    if (lore.reduce((n, e) => n + e.content.length, 0) > 54000)
      throw new Error('Lore paket melebihi 54.000 karakter per sesi.');
    for (const [table, limit] of [
      ['long_memories', 20],
      ['short_memories', 5],
    ] as const)
      if (
        (records[table] ?? []).filter(
          (v) => 'sessionId' in v && v.sessionId === sessionId && 'status' in v && v.status !== 'archived',
        ).length > limit
      )
        throw new Error('Kapasitas memori paket tidak valid.');
  }
  const allowed: Partial<Record<ContentPackage['kind'], TableName[]>> = {
    character: ['characters'],
    story: ['imported_assets'],
    lore: ['sessions', 'lore_entries', 'lore_categories', 'lore_versions'],
  };
  if (
    allowed[envelope.kind] &&
    Object.keys(records).some((k) => !allowed[envelope.kind]!.includes(k as TableName))
  )
    throw new Error('Paket aset berisi jenis data yang tidak diizinkan.');
  for (const asset of (records.imported_assets ?? []) as Entity<'imported_assets'>[])
    if (asset.data.lore.reduce((n, e) => n + e.content.length, asset.data.rules.length) > 54000)
      throw new Error('Lore aset melebihi kapasitas.');
  for (const asset of (records.imported_assets ?? []) as Entity<'imported_assets'>[])
    for (const relation of asset.data.relationships)
      if (
        !asset.data.characters.some((c) => c.name === relation.fromName) ||
        (relation.toName !== 'player' && !asset.data.characters.some((c) => c.name === relation.toName))
      )
        throw new Error('Preset hubungan paket tidak valid.');
  // Schemas strip all unknown properties, including credential-like fields. Records never include the credential vault.
  return { ...envelope, records: records as ContentPackage['records'] };
}
function envelope(
  kind: ContentPackage['kind'],
  name: string,
  records: ContentPackage['records'],
): ContentPackage {
  return {
    format: 'neunova',
    schemaVersion: 2,
    appVersion: '0.1.0-alpha.3',
    exportedAt: now(),
    kind,
    name,
    records,
  };
}
export async function makeSessionPackage(
  sessionId: string,
  repository: Repository = repo,
  preserveLoreLinks = false,
): Promise<ContentPackage> {
  const session = await repository.get('sessions', sessionId);
  if (!session) throw new Error('Sesi tidak ditemukan.');
  const records: Partial<Record<TableName, Entities[TableName][]>> = { sessions: [session] };
  for (const table of SESSION_TABLES.filter((t) => t !== 'backups' && t !== 'task_queue'))
    records[table] = (await repository.forSession(table, sessionId)).filter(
      (v) => !('replacesId' in v && v.replacesId),
    );
  if (!preserveLoreLinks)
    for (const entry of records.lore_entries ?? []) if ('linkId' in entry) delete entry.linkId;
  return envelope('session', session.title, records as ContentPackage['records']);
}
export async function makeFullPackage(repository: Repository = repo): Promise<ContentPackage> {
  return repository.locked(LORE_WRITE_LOCK, async () => {
    const records: Partial<Record<TableName, Entities[TableName][]>> = {};
    for (const table of TABLES.filter(
      (t) => !SESSION_TABLES.includes(t) || ['characters', 'ai_configs'].includes(t),
    ))
      records[table] = await repository.all(table);
    for (const session of await repository.all('sessions')) {
      const pack = await makeSessionPackage(session.id, repository, true);
      for (const [key, values] of Object.entries(pack.records))
        if (key !== 'sessions') records[key as TableName] = [...(records[key as TableName] ?? []), ...values];
    }
    const linked = (records.lore_entries ?? []) as Entity<'lore_entries'>[];
    const counts = new Map<string, number>();
    for (const entry of linked)
      if (entry.linkId) counts.set(entry.linkId, (counts.get(entry.linkId) ?? 0) + 1);
    for (const entry of linked) if (entry.linkId && counts.get(entry.linkId)! < 2) delete entry.linkId;
    return envelope('full', 'Cadangan NeuNova', records as ContentPackage['records']);
  });
}
export function makeAssetPackage(
  table: 'characters' | 'imported_assets',
  values: (Entity<'characters'> | Entity<'imported_assets'>)[],
): ContentPackage {
  const clean = values.map((v) => {
    if ('sessionId' in v) {
      const clone = { ...v };
      delete clone.sessionId;
      return clone;
    }
    return v;
  });
  return envelope(table === 'characters' ? 'character' : 'story', 'Koleksi NeuNova', { [table]: clean });
}
export async function makeLorePackage(sessionId: string) {
  const session = await repo.get('sessions', sessionId);
  if (!session) throw new Error('Sesi tidak ditemukan.');
  return envelope('lore', `Lore · ${session.title}`, {
    sessions: [{ ...session, characterIds: [], completedRounds: 0, draft: '', threads: [], resources: [] }],
    lore_entries: (await repo.forSession('lore_entries', sessionId)).map((e) => ({
      ...e,
      linkId: undefined,
    })),
    lore_categories: await repo.forSession('lore_categories', sessionId),
    lore_versions: await repo.forSession('lore_versions', sessionId),
  });
}
export async function importPackage(
  pack: ContentPackage,
  restoreSettings = false,
  repository: Repository = repo,
) {
  const validated = validatePackage(JSON.stringify(pack));
  const globalTables: TableName[] = [
    'app_settings',
    'profiles',
    'node_configs',
    'themes',
    'api_providers',
    'ai_configs',
  ];
  const remap = new Map<string, string>();
  for (const [key, values] of Object.entries(validated.records))
    for (const value of values)
      if (!(
        globalTables.includes(key as TableName) &&
        restoreSettings &&
        !('sessionId' in value && value.sessionId)
      ))
        remap.set(value.id, uid());
  for (const entry of validated.records.lore_entries ?? [])
    if (entry.linkId && !remap.has(entry.linkId)) remap.set(entry.linkId, uid());
  for (const session of validated.records.sessions ?? [])
    for (const item of [...session.threads, ...session.resources]) remap.set(item.id, uid());
  const ops: Operation[] = [];
  for (const [key, values] of Object.entries(validated.records)) {
    const table = key as TableName;
    if (table === 'task_queue' || table === 'backups' || table === 'api_providers') continue;
    for (const value of values) {
      if (table === 'messages' && 'replacesId' in value && value.replacesId) continue;
      if (globalTables.includes(table) && !restoreSettings && !('sessionId' in value && value.sessionId))
        continue;
      let record = schemas[table].parse(remapReferences(value, remap));
      if (table === 'sessions')
        record = {
          ...record,
          title: `${(record as Entity<'sessions'>).title.slice(0, 110)} · import`,
          lastActivity: now(),
        } as Entity<'sessions'>;
      if (table === 'app_settings') record = { ...record, consent: false } as Entity<'app_settings'>;
      if (table === 'messages' && (record as Entity<'messages'>).status === 'streaming')
        record = { ...record, status: 'cancelled' } as Entity<'messages'>;
      if (table === 'node_configs')
        record = {
          ...record,
          status: (record as Entity<'node_configs'>).enabled ? 'READY' : 'DISABLED',
        } as Entity<'node_configs'>;
      if (table === 'imported_assets') record = { ...record, builtin: false } as Entity<'imported_assets'>;
      ops.push({ type: 'put', table, value: record });
    }
  }
  // Parents first for native foreign keys; one transaction prevents half-restored packages.
  ops.sort((a, b) => Number(b.table === 'sessions') - Number(a.table === 'sessions'));
  await repository.transaction(ops);
  return { records: ops.length, sessionIds: (validated.records.sessions ?? []).map((s) => remap.get(s.id)!) };
}
export async function exportPackage(pack: ContentPackage) {
  const text = JSON.stringify(validatePackage(JSON.stringify(pack)), null, 2);
  await downloadText(`${pack.name}-${new Date().toISOString().slice(0, 10)}.neunova.json`, text);
  await repo.put('backups', {
    ...stamp(),
    name: pack.name,
    type: pack.kind === 'full' ? 'full' : 'session',
    size: new TextEncoder().encode(text).length,
  });
}
export async function createCheckpoint(sessionId: string, name: string, repository: Repository = repo) {
  if ((await repository.forSession('messages', sessionId)).some((m) => m.status === 'streaming'))
    throw new Error('Hentikan atau tunggu generasi sebelum membuat checkpoint.');
  const data = JSON.stringify(await makeSessionPackage(sessionId, repository));
  if (data.length > 12_000_000) throw new Error('Checkpoint terlalu besar. Ekspor sesi sebagai file.');
  await repository.put('backups', {
    ...stamp(),
    sessionId,
    name,
    type: 'checkpoint',
    size: new TextEncoder().encode(data).length,
    data,
  });
}
export async function forkCheckpoint(checkpoint: Entity<'backups'>) {
  if (!checkpoint.data) throw new Error('Data checkpoint tidak tersedia.');
  return importPackage(validatePackage(checkpoint.data));
}
export async function readPackageFile(file: File) {
  if (file.size > MAX_BYTES) throw new Error('File melebihi batas 25 MB.');
  if (!/\.json$/i.test(file.name))
    throw new Error('Hanya paket .json yang didukung; arsip dan skrip tidak dieksekusi.');
  return validatePackage(await file.text());
}
