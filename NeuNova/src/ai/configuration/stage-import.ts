import { z } from 'zod';
import { StageSchema, schemas, now, type Provider, type Settings } from '../../types/domain';
import { PROVIDERS, PRIMARY_TASKS, defaultSettings, makeStageNode, stageNodeId } from '../../types/defaults';
import { DEFAULT_STAGE_COUNT, MAX_API_JSON_BYTES, MAX_IMPORT_STAGES } from '../../types/stages';
import { repo, putOp, type Repository } from '../../database/repositories/repository';
import { vault, type VaultEntry } from '../../core/security/vault';

const credential = z
  .string()
  .max(4096)
  .trim()
  .refine((s) => !/\s/.test(s))
  .default('');
const model = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine((s) => !/\s/.test(s));
const importSchema = z
  .object({
    architecture: z
      .string()
      .regex(/^(auto|[1-9]\d{0,6}\(1:1:1\))$/)
      .optional(),
    models: z
      .object({ gemini: model.optional(), openrouter: model.optional(), groq: model.optional() })
      .strict()
      .optional(),
    neuron_stages: z
      .array(
        z
          .object({ stage: StageSchema, gemini: credential, openrouter: credential, groq: credential })
          .strict(),
      )
      .min(1)
      .max(MAX_IMPORT_STAGES),
  })
  .strict();
export type StageKeyPackage = z.infer<typeof importSchema>;
/** Do not surface JSON.parse/Zod messages: they may contain pasted credentials. */
export function parseStageKeys(text: string): StageKeyPackage {
  if (new TextEncoder().encode(text).length > MAX_API_JSON_BYTES)
    throw new Error('JSON API terlalu besar. Maksimum 1 MiB per impor.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('JSON belum valid. Periksa koma, tanda kutip, dan kurung. Kunci tidak dicatat di log.');
  }
  if (raw && typeof raw === 'object' && 'cortex' in raw)
    throw new Error(
      'Format ini tanpa kunci Cortex terpisah. Hapus properti cortex; gunakan neuron_stages saja.',
    );
  const parsed = importSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error(
      'Format API tidak valid. Gunakan neuron_stages berisi stage angka positif dan kunci string gemini/openrouter/groq; models opsional. Properti asing, spasi dalam kunci, dan nilai terlalu panjang ditolak.',
    );
  const unique = new Set(parsed.data.neuron_stages.map((s) => s.stage));
  if (unique.size !== parsed.data.neuron_stages.length)
    throw new Error('Nomor stage duplikat. Setiap T hanya boleh muncul sekali dalam JSON.');
  return { ...parsed.data, neuron_stages: [...parsed.data.neuron_stages].sort((a, b) => a.stage - b.stage) };
}
export function stageImportSummary(pack: StageKeyPackage) {
  const counts = Object.fromEntries(
    PROVIDERS.map((p) => [p, pack.neuron_stages.filter((s) => !!s[p]).length]),
  ) as Record<Provider, number>;
  const values = pack.neuron_stages.flatMap((s) => PROVIDERS.map((p) => s[p]).filter(Boolean));
  const stages = pack.neuron_stages.length;
  return {
    stages,
    counts,
    filled: values.length,
    blank: stages * 3 - values.length,
    duplicateValues: values.length - new Set(values).size,
    architectureAdjusted:
      !!pack.architecture && pack.architecture !== 'auto' && pack.architecture !== `${stages}(1:1:1)`,
  };
}
export function createStageTemplate(
  count = DEFAULT_STAGE_COUNT,
  models = defaultSettings().providers,
): string {
  if (!Number.isInteger(count) || count < 1 || count > MAX_IMPORT_STAGES)
    throw new Error('Jumlah stage template harus 1–1.000.');
  return JSON.stringify(
    {
      architecture: `${count}(1:1:1)`,
      models: Object.fromEntries(PROVIDERS.map((p) => [p, models[p].model])),
      neuron_stages: Array.from({ length: count }, (_, index) => ({
        stage: index + 1,
        gemini: '',
        openrouter: '',
        groq: '',
      })),
    },
    null,
    2,
  );
}
export async function applyStageKeys(text: string, repository: Repository = repo) {
  const pack = parseStageKeys(text);
  const summary = stageImportSummary(pack);
  if (!summary.filled)
    throw new Error('Isi minimal satu kunci sebelum menyimpan. Nilai kosong tidak menghapus kunci lama.');
  return repository.locked('stage-credentials-import', async () => {
    if (!vault.native && vault.hasEncrypted() && !vault.unlocked())
      throw new Error('Buka vault terenkripsi sebelum mengimpor kunci.');
    const current = (await repository.get('app_settings', 'settings')) ?? defaultSettings();
    const settings: Settings = schemas.app_settings.parse({
      ...current,
      providers: Object.fromEntries(
        PROVIDERS.map((provider) => [
          provider,
          {
            ...current.providers[provider],
            ...(pack.models?.[provider] ? { model: pack.models[provider] } : {}),
          },
        ]),
      ),
      updatedAt: now(),
    });
    const existing = await repository.all('node_configs');
    const entries: VaultEntry[] = [];
    const previous: VaultEntry[] = [];
    const ops = [putOp('app_settings', settings)];
    for (const stage of pack.neuron_stages)
      for (const provider of PROVIDERS) {
        const old = existing.find((n) => n.id === stageNodeId(provider, stage.stage));
        const supplied = !!stage[provider];
        const node = schemas.node_configs.parse({
          ...(old ?? makeStageNode(settings, provider, stage.stage)),
          ...(pack.models?.[provider] ? { model: pack.models[provider] } : {}),
          ...(supplied
            ? {
                task: PRIMARY_TASKS[provider],
                priority: 50,
                enabled: true,
                status: old?.status === 'WORKING' ? 'WORKING' : 'READY',
              }
            : {}),
          updatedAt: now(),
        });
        ops.push(putOp('node_configs', node));
        if (supplied) {
          const scope = `stage.${stage.stage}`;
          previous.push({ provider, scope, value: (await vault.getOwn(provider, scope)) ?? '' });
          entries.push({ provider, scope, value: stage[provider] });
        }
      }
    // Only non-secret configuration enters the repository. Blank/omitted stages never delete old keys.
    await vault.setMany(entries);
    try {
      await repository.transaction(ops);
    } catch {
      try {
        await vault.setMany(previous);
      } catch {
        throw new Error(
          'Konfigurasi gagal disimpan dan rollback vault belum terkonfirmasi. Periksa penyimpanan sebelum mengimpor ulang.',
        );
      }
      throw new Error(
        'Konfigurasi gagal disimpan. Perubahan kunci dibatalkan; data sebelumnya dipertahankan.',
      );
    }
    return { summary, settings };
  });
}
