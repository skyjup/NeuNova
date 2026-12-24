import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import {
  parseStageKeys,
  stageImportSummary,
  createStageTemplate,
  applyStageKeys,
} from '../../src/ai/configuration/stage-import';
import { PROVIDERS, defaultSettings, defaultNodes, stageNodeId } from '../../src/types/defaults';
import { schemas } from '../../src/types/domain';
import { Repository } from '../../src/database/repositories/repository';
import { IndexedDBDriver } from '../../src/database/adapters/indexeddb';
import { vault } from '../../src/core/security/vault';
import { makeFullPackage, validatePackage, importPackage } from '../../src/import-export/packages';
const stored = new Map<string, string>();
let repository: Repository;
const fixture = (count = 13) => ({
  architecture: `${count}(1:1:1)`,
  models: { gemini: 'gemini-3.5-flash-lite', openrouter: 'openrouter/free', groq: 'openai/gpt-oss-20b' },
  neuron_stages: Array.from({ length: count }, (_, index) => ({
    stage: index + 1,
    gemini: `fixture-gemini-${index + 1}`,
    openrouter: `fixture-openrouter-${index + 1}`,
    groq: `fixture-groq-${index + 1}`,
  })),
});
beforeEach(async () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => {
        stored.set(k, v);
      },
      removeItem: (k: string) => {
        stored.delete(k);
      },
    },
  });
  vault.lock();
  stored.clear();
  repository = new Repository(new IndexedDBDriver(`stages-${crypto.randomUUID()}`));
  await repository.put('app_settings', defaultSettings());
  for (const node of defaultNodes(defaultSettings())) await repository.put('node_configs', node);
});
afterEach(async () => {
  vault.lock();
  await repository.driver.close();
  vi.restoreAllMocks();
});
test('single JSON parses thirteen triplets, with no Cortex or secret output in summary', () => {
  const parsed = parseStageKeys(JSON.stringify(fixture()));
  const summary = stageImportSummary(parsed);
  expect(summary).toMatchObject({
    stages: 13,
    filled: 39,
    blank: 0,
    counts: { gemini: 13, openrouter: 13, groq: 13 },
  });
  expect(JSON.stringify(summary)).not.toContain('fixture-');
  const template = JSON.parse(createStageTemplate());
  expect(template.neuron_stages).toHaveLength(13);
  expect(template).not.toHaveProperty('cortex');
  expect(stageImportSummary(parseStageKeys(JSON.stringify(template))).filled).toBe(0);
});
test('stage fourteen/fifteen and nonconsecutive positive stages are not capped at thirteen', () => {
  const pack = fixture(15);
  pack.architecture = '13(1:1:1)';
  expect(stageImportSummary(parseStageKeys(JSON.stringify(pack)))).toMatchObject({
    stages: 15,
    filled: 45,
    architectureAdjusted: true,
  });
  expect(schemas.node_configs.parse({ ...defaultNodes(defaultSettings())[0], slot: 150 }).slot).toBe(150);
  expect(
    parseStageKeys(JSON.stringify({ neuron_stages: [{ stage: 200, gemini: 'fixture' }] })).neuron_stages[0],
  ).toMatchObject({ stage: 200, openrouter: '', groq: '' });
});
test('duplicates, wrong field types, extra Cortex and malformed JSON fail without leaking values', () => {
  const bad = fixture();
  bad.neuron_stages[1].stage = 1;
  expect(() => parseStageKeys(JSON.stringify(bad))).toThrow('duplikat');
  for (const text of [
    '{"SECRET_PRIVATE_KEY":',
    JSON.stringify({ neuron_stages: [{ stage: 0, gemini: 'SECRET_PRIVATE_KEY' }] }),
    JSON.stringify({ ...fixture(), cortex: { gemini: 'SECRET_PRIVATE_KEY' } }),
    JSON.stringify({ neuron_stages: [{ stage: 1, groq: { key: 'SECRET_PRIVATE_KEY' } }] }),
  ]) {
    try {
      parseStageKeys(text);
      throw new Error('unexpected success');
    } catch (e) {
      expect(String(e)).not.toContain('SECRET_PRIVATE_KEY');
      expect(String(e)).not.toContain('unexpected success');
    }
  }
});
test('bulk saves every provider/stage key to vault only and never sends a network request', async () => {
  const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network forbidden'));
  const result = await applyStageKeys(JSON.stringify(fixture()), repository);
  expect(result.summary.filled).toBe(39);
  for (let stage = 1; stage <= 13; stage++)
    for (const provider of PROVIDERS)
      expect(await vault.getStage(provider, stage)).toBe(`fixture-${provider}-${stage}`);
  const nodes = await repository.all('node_configs');
  expect(nodes).toHaveLength(39);
  expect(nodes.every((n) => n.enabled)).toBe(true);
  expect(JSON.stringify(await makeFullPackage(repository))).not.toContain('fixture-');
  expect(stored.size).toBe(0);
  expect(network).not.toHaveBeenCalled();
  expect(result.settings.consent).toBe(false);
});
test('adding T14 and T15 merges without deleting existing keys; blanks preserve existing values', async () => {
  await applyStageKeys(JSON.stringify(fixture()), repository);
  const pack = fixture(15);
  pack.neuron_stages = pack.neuron_stages.slice(13);
  await applyStageKeys(JSON.stringify(pack), repository);
  expect(await vault.getStage('groq', 1)).toBe('fixture-groq-1');
  expect(await vault.getStage('gemini', 15)).toBe('fixture-gemini-15');
  expect(await repository.all('node_configs')).toHaveLength(45);
  await applyStageKeys(
    JSON.stringify({
      neuron_stages: [{ stage: 14, gemini: '', openrouter: 'replacement-fixture', groq: '' }],
    }),
    repository,
  );
  expect(await vault.getStage('gemini', 14)).toBe('fixture-gemini-14');
  expect(await vault.getStage('openrouter', 14)).toBe('replacement-fixture');
  const backup = validatePackage(JSON.stringify(await makeFullPackage(repository)));
  expect(backup.records.node_configs?.find((n) => n.id === stageNodeId('gemini', 15))?.slot).toBe(15);
  await importPackage(backup, true, repository);
  expect(await repository.all('node_configs')).toHaveLength(45);
});
test('encrypted stage keys round-trip, masks are not written to repository, and legacy key remains usable', async () => {
  await vault.set('gemini', 'legacy-fixture');
  await vault.enableEncryption('long-fixture-password');
  await applyStageKeys(JSON.stringify(fixture(15)), repository);
  expect([...stored.values()].join('')).not.toContain('fixture-gemini');
  vault.lock();
  expect(await vault.stageNumbers('gemini')).toEqual([]);
  await expect(applyStageKeys(JSON.stringify(fixture()), repository)).rejects.toThrow('Buka vault');
  await vault.unlock('long-fixture-password');
  expect(await vault.getStage('openrouter', 15)).toBe('fixture-openrouter-15');
  expect(await vault.get('gemini')).toBe('legacy-fixture');
});
test('failed configuration commit rolls vault back to prior snapshot', async () => {
  await vault.setStage('gemini', 1, 'original-fixture');
  vi.spyOn(repository, 'transaction').mockRejectedValueOnce(new Error('disk full'));
  await expect(applyStageKeys(JSON.stringify(fixture(2)), repository)).rejects.toThrow('dibatalkan');
  expect(await vault.getStage('gemini', 1)).toBe('original-fixture');
  expect(await vault.getStage('groq', 2)).toBeUndefined();
});
test('encrypted storage failure does not publish any partial bulk edit', async () => {
  await vault.setStage('gemini', 1, 'old-fixture');
  await vault.enableEncryption('long-fixture-password');
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  await expect(applyStageKeys(JSON.stringify(fixture(2)), repository)).rejects.toThrow();
  expect(await vault.getStage('gemini', 1)).toBe('old-fixture');
  expect(await vault.getStage('groq', 2)).toBeUndefined();
});
