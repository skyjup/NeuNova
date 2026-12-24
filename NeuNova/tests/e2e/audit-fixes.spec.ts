import { test, expect, type Page } from '@playwright/test';
import type { LoreEntry } from '../../src/types/domain';
async function story(page: Page, title: string) {
  await page.goto('/');
  await page.locator('.heading-actions').getByRole('button', { name: 'Cerita baru' }).click();
  await page.getByRole('dialog').getByLabel('Nama ceritamu').fill(title);
  await page.getByRole('dialog').getByRole('button', { name: 'Ciptakan cerita' }).click();
  await expect(page.getByLabel('Pesan roleplay')).toBeVisible();
  return page.url().split('/chat/')[1];
}
async function openLore(page: Page, sessionId: string) {
  await page.goto(`/#/chat/${sessionId}`);
  await page.getByRole('button', { name: 'Lore dunia', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
async function entries(page: Page, sessionId: string): Promise<LoreEntry[]> {
  return page.evaluate(async (id) => {
    const path = '/src/database/repositories/repository.ts';
    const { repo } = (await import(path)) as typeof import('../../src/database/repositories/repository');
    return repo.forSession('lore_entries', id);
  }, sessionId);
}
async function createLore(page: Page, sessionId: string, content: string) {
  await openLore(page, sessionId);
  await page.getByRole('dialog').getByRole('button', { name: 'Bagian baru' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bagian lore baru' });
  await dialog.getByLabel('Judul').fill('Aturan pelabuhan');
  await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
  await page.getByLabel('Isi lore', { exact: true }).fill(content);
  await expect.poll(async () => (await entries(page, sessionId))[0]?.content).toBe(content);
}
async function bulk(page: Page, stage: number) {
  await page.getByLabel('JSON seluruh API', { exact: true }).fill(
    JSON.stringify({
      neuron_stages: [{ stage, gemini: `e2e-audit-stage-${stage}-fixture-only`, openrouter: '', groq: '' }],
    }),
  );
  await page.getByRole('button', { name: 'Simpan semua API', exact: true }).click();
  await expect(page.getByLabel('JSON seluruh API', { exact: true })).toHaveValue('');
}
async function stages(page: Page) {
  return page.evaluate(async () => {
    const path = '/src/core/security/vault.ts';
    const { vault } = (await import(path)) as typeof import('../../src/core/security/vault');
    return vault.stageNumbers('gemini');
  });
}
async function unlock(page: Page, password = 'e2e-audit-vault-password') {
  await page.getByLabel('Kata sandi vault', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Buka vault', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kunci vault', exact: true })).toBeVisible();
}

test('manual lore links sync both ways, survive reload and detach without sharing either memory layer', async ({
  page,
  context,
}) => {
  let requests = 0;
  const errors: string[] = [];
  context.on('request', (r) => {
    if (/googleapis|openrouter\.ai|groq\.com/.test(r.url())) requests++;
  });
  page.on('pageerror', (e) => errors.push(e.message));
  const a = await story(page, 'Pelabuhan A'),
    b = await story(page, 'Pelabuhan B'),
    c = await story(page, 'Percakapan C');
  await createLore(page, a, 'LORE_PILIHAN_BERSAMA');
  await page.evaluate(
    async (ids) => {
      const db = '/src/database/repositories/repository.ts',
        types = '/src/types/domain.ts';
      const { repo } = (await import(db)) as typeof import('../../src/database/repositories/repository');
      const { schemas, stamp } = (await import(types)) as typeof import('../../src/types/domain');
      for (const [index, id] of ids.entries())
        for (const layer of ['long', 'short'] as const)
          await repo.put(
            layer === 'long' ? 'long_memories' : 'short_memories',
            schemas.long_memories.parse({
              ...stamp(),
              sessionId: id,
              layer,
              content: `MEMORI_PRIVAT_${index}_${layer}`,
              confidence: 1,
              sourceType: 'confirmed',
            }),
          );
    },
    [a, b],
  );
  await page.getByRole('button', { name: 'Tautkan lore', exact: true }).click();
  const links = page.getByRole('dialog', { name: 'Tautan lore', exact: true });
  await links.getByLabel('Tautkan ke Pelabuhan B', { exact: true }).check();
  await links.getByRole('button', { name: 'Tautkan ke 1 percakapan', exact: true }).click();
  await expect(links).toHaveCount(0);
  await expect(page.locator('.lore-linkbar')).toContainText('2 percakapan');
  expect(await entries(page, c)).toHaveLength(0);
  const [source] = await entries(page, a),
    [copy] = await entries(page, b);
  expect(copy.linkId).toBe(source.linkId);
  expect(copy.id).not.toBe(source.id);
  const other = await context.newPage();
  other.on('pageerror', (e) => errors.push(e.message));
  await openLore(other, b);
  await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('LORE_PILIHAN_BERSAMA');
  await other.getByLabel('Isi lore', { exact: true }).fill('LORE_DIUBAH_DARI_B');
  await expect(page.getByLabel('Isi lore', { exact: true })).toHaveValue('LORE_DIUBAH_DARI_B');
  const contexts = await page.evaluate(
    async (ids) => {
      const db = '/src/database/repositories/repository.ts',
        builder = '/src/ai/context/builder.ts',
        defaults = '/src/types/defaults.ts';
      const { repo } = (await import(db)) as typeof import('../../src/database/repositories/repository');
      const { buildContext } = (await import(builder)) as typeof import('../../src/ai/context/builder');
      const { defaultSettings } = (await import(defaults)) as typeof import('../../src/types/defaults');
      return Promise.all(
        ids.map(async (id) =>
          JSON.stringify(
            await buildContext(
              (await repo.get('sessions', id))!,
              'LORE_DIUBAH_DARI_B',
              defaultSettings().engine,
            ),
          ),
        ),
      );
    },
    [a, b],
  );
  expect(contexts[0]).toContain('MEMORI_PRIVAT_0_long');
  expect(contexts[0]).toContain('MEMORI_PRIVAT_0_short');
  expect(contexts[0]).not.toContain('MEMORI_PRIVAT_1');
  expect(contexts[1]).not.toContain('MEMORI_PRIVAT_0');
  await page.reload();
  await page.getByRole('button', { name: 'Lore dunia', exact: true }).click();
  await expect(page.getByLabel('Isi lore', { exact: true })).toHaveValue('LORE_DIUBAH_DARI_B');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Kelola tautan', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Tautan lore', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.keyboard.press('Escape');
  await other.getByRole('button', { name: 'Kelola tautan', exact: true }).click();
  await other.getByRole('button', { name: 'Putus tautan sesi ini', exact: true }).click();
  await other
    .getByRole('dialog', { name: 'Putus tautan bagian ini?' })
    .getByRole('button', { name: 'Lanjutkan', exact: true })
    .click();
  await expect(other.locator('.lore-linkbar')).toContainText('Lore lokal');
  await page.getByLabel('Isi lore', { exact: true }).fill('HANYA_A_SETELAH_PUTUS');
  await expect.poll(async () => (await entries(page, a))[0].content).toBe('HANYA_A_SETELAH_PUTUS');
  expect((await entries(other, b))[0].content).toBe('LORE_DIUBAH_DARI_B');
  expect(requests).toBe(0);
  expect(errors).toEqual([]);
});

test('B5 clean editors refresh across tabs; dirty editors expose conflicts and save a separate local draft', async ({
  page,
  context,
}) => {
  const id = await story(page, 'Konflik lore');
  await createLore(page, id, 'ORIGINAL');
  const other = await context.newPage();
  await openLore(other, id);
  await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('ORIGINAL');
  await page.getByLabel('Isi lore', { exact: true }).fill('NEW_FROM_A');
  await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('NEW_FROM_A');
  // Hold only the editor's debounce, representing a slow/paused tab, not application source changes.
  await other.evaluate(() => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((callback: TimerHandler, delay?: number, ...args: unknown[]) =>
      original(callback, delay === 650 ? 5000 : delay, ...args)) as typeof window.setTimeout;
  });
  await other.getByLabel('Isi lore', { exact: true }).fill('B_UNSAVED_DRAFT');
  await page.getByLabel('Isi lore', { exact: true }).fill('LATEST_SAVED_A');
  await expect(other.locator('.lore-conflict')).toBeVisible();
  await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('B_UNSAVED_DRAFT');
  expect((await entries(page, id))[0].content).toBe('LATEST_SAVED_A');
  await other.getByRole('button', { name: 'Simpan draf sebagai bagian baru', exact: true }).click();
  await expect(other.getByLabel('Judul bagian lore')).toHaveValue('Aturan pelabuhan · draf');
  const saved = await entries(page, id);
  expect(saved).toHaveLength(2);
  expect(saved.map((e) => e.content).sort()).toEqual(['B_UNSAVED_DRAFT', 'LATEST_SAVED_A']);
  expect(saved.every((e) => !e.linkId)).toBe(true);
  // A stale deletion request archives the actual latest record, not the caller's old snapshot.
  const preserved = await page.evaluate(async (sessionId) => {
    const db = '/src/database/repositories/repository.ts',
      engine = '/src/lore/engine.ts';
    const { repo } = (await import(db)) as typeof import('../../src/database/repositories/repository');
    const { removeLore } = (await import(engine)) as typeof import('../../src/lore/engine');
    const current = (await repo.forSession('lore_entries', sessionId)).find(
      (e) => e.title === 'Aturan pelabuhan',
    )!;
    await removeLore({ ...current, content: 'OLD_EDITOR_SNAPSHOT', version: 1 });
    return (await repo.forSession('lore_versions', sessionId)).find((v) => v.reason === 'Sebelum penghapusan')
      ?.content;
  }, id);
  expect(preserved).toBe('LATEST_SAVED_A');
});

test('B6 encrypted imports merge across tabs, including concurrent saves; password rotation blocks stale writes', async ({
  page,
  context,
}) => {
  let requests = 0;
  context.on('request', (r) => {
    if (/googleapis|openrouter\.ai|groq\.com/.test(r.url())) requests++;
  });
  await page.goto('/#/settings?tab=providers');
  await bulk(page, 1);
  await page
    .getByLabel('Kata sandi baru (minimal 12 karakter)', { exact: true })
    .fill('e2e-audit-vault-password');
  await page.getByRole('button', { name: 'Aktifkan penyimpanan terenkripsi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kunci vault', exact: true })).toBeVisible();
  const other = await context.newPage();
  await other.goto('/#/settings?tab=providers');
  await unlock(other);
  await bulk(page, 14);
  await bulk(other, 15);
  await Promise.all([bulk(page, 16), bulk(other, 17)]);
  const fresh = await context.newPage();
  await fresh.goto('/#/settings?tab=providers');
  await unlock(fresh);
  expect(await stages(fresh)).toEqual([1, 14, 15, 16, 17]);
  expect(await stages(page)).toEqual([1, 14, 15, 16, 17]);
  await page
    .getByLabel('Kata sandi baru (minimal 12 karakter)', { exact: true })
    .fill('e2e-audit-rotated-password');
  await page.getByRole('button', { name: 'Ganti kata sandi', exact: true }).click();
  await expect(other.getByRole('button', { name: 'Buka vault', exact: true })).toBeVisible();
  const rejected = await other.evaluate(async () => {
    const path = '/src/core/security/vault.ts';
    const { vault } = (await import(path)) as typeof import('../../src/core/security/vault');
    try {
      await vault.setStage('gemini', 18, 'e2e-audit-stale-fixture');
      return false;
    } catch {
      return true;
    }
  });
  expect(rejected).toBe(true);
  await unlock(other, 'e2e-audit-rotated-password');
  expect(await stages(other)).toEqual([1, 14, 15, 16, 17]);
  expect(await other.evaluate(() => localStorage.getItem('neunova-encrypted-vault-v1'))).not.toContain(
    'e2e-audit-stage-',
  );
  expect(requests).toBe(0);
});

test('B2 regeneration without a key keeps the reply; startup drops interrupted replacement only', async ({
  page,
}) => {
  const id = await story(page, 'Regenerasi aman');
  const assistantId = await page.evaluate(async (sessionId) => {
    const db = '/src/database/repositories/repository.ts',
      types = '/src/types/domain.ts';
    const { repo, putOp } = (await import(db)) as typeof import('../../src/database/repositories/repository');
    const { schemas, stamp } = (await import(types)) as typeof import('../../src/types/domain');
    const user = schemas.messages.parse({
      ...stamp(),
      sessionId,
      role: 'user',
      content: 'Halo penjaga.',
      status: 'complete',
      createdAt: '2025-01-01T00:00:00.000Z',
    });
    const assistant = schemas.messages.parse({
      ...stamp(),
      sessionId,
      role: 'assistant',
      content: 'JAWABAN_LAMA_TETAP_ADA',
      status: 'complete',
      replyTo: user.id,
      createdAt: '2025-01-01T00:00:01.000Z',
    });
    const s = (await repo.get('sessions', sessionId))!;
    await repo.transaction([
      putOp('messages', user),
      putOp('messages', assistant),
      putOp('sessions', { ...s, completedRounds: 1 }),
    ]);
    return assistant.id;
  }, id);
  await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  await page.getByLabel('Buat ulang respons', { exact: true }).click();
  await expect(page.locator('.toast.error')).toBeVisible();
  await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  await page.evaluate(
    async ({ sessionId, originalId }) => {
      const db = '/src/database/repositories/repository.ts',
        types = '/src/types/domain.ts';
      const { repo } = (await import(db)) as typeof import('../../src/database/repositories/repository');
      const { schemas, stamp } = (await import(types)) as typeof import('../../src/types/domain');
      const original = (await repo.get('messages', originalId, sessionId))!;
      await repo.put(
        'messages',
        schemas.messages.parse({
          ...stamp(),
          sessionId,
          role: 'assistant',
          content: 'UNFINISHED_REPLACEMENT',
          status: 'streaming',
          replyTo: original.replyTo,
          replacesId: originalId,
        }),
      );
    },
    { sessionId: id, originalId: assistantId },
  );
  await page.reload();
  await expect(page.locator('.chat-message.assistant')).toHaveCount(1);
  await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
});

test('B5 remote deletion preserves the open editor text until the user saves an independent draft', async ({
  page,
  context,
}) => {
  const id = await story(page, 'Lore terhapus lintas tab');
  await createLore(page, id, 'ISI_PENTING');
  const other = await context.newPage();
  await openLore(other, id);
  await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('ISI_PENTING');
  await page.getByLabel('Hapus bagian lore', { exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Hapus bagian lore?' })
    .getByRole('button', { name: 'Ya, lanjutkan' })
    .click();
  await expect.poll(async () => (await entries(page, id)).length).toBe(0);
  await expect(other.locator('.lore-conflict')).toBeVisible();
  await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('ISI_PENTING');
  await other.getByRole('button', { name: 'Simpan draf sebagai bagian baru', exact: true }).click();
  await expect(other.getByLabel('Judul bagian lore')).toHaveValue('Aturan pelabuhan · draf');
  expect((await entries(other, id))[0].content).toBe('ISI_PENTING');
});

test('B6 removing a key or deleting the vault cannot be undone by a stale tab snapshot', async ({
  page,
  context,
}) => {
  await page.goto('/#/settings?tab=providers');
  await bulk(page, 1);
  await bulk(page, 14);
  await page
    .getByLabel('Kata sandi baru (minimal 12 karakter)', { exact: true })
    .fill('e2e-audit-vault-password');
  await page.getByRole('button', { name: 'Aktifkan penyimpanan terenkripsi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kunci vault', exact: true })).toBeVisible();
  const other = await context.newPage();
  await other.goto('/#/settings?tab=providers');
  await unlock(other);
  await page.evaluate(async () => {
    const path = '/src/core/security/vault.ts';
    const { vault } = (await import(path)) as typeof import('../../src/core/security/vault');
    await vault.removeStage('gemini', 14);
  });
  await bulk(other, 15);
  await page.reload();
  await unlock(page);
  expect(await stages(page)).toEqual([1, 15]);
  await page.getByRole('button', { name: 'Hapus vault', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Hapus vault terenkripsi?' })
    .getByRole('button', { name: 'Ya, lanjutkan' })
    .click();
  await expect(
    other.getByRole('button', { name: 'Aktifkan penyimpanan terenkripsi', exact: true }),
  ).toBeVisible();
  expect(await stages(other)).toEqual([]);
  expect(await other.evaluate(() => localStorage.getItem('neunova-encrypted-vault-v1'))).toBeNull();
});
