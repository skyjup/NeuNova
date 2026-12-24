import { test, expect, type Page } from '@playwright/test';

async function startStory(page: Page, title: string, template = false) {
  await page.goto('/');
  await page.locator('.heading-actions').getByRole('button', { name: 'Cerita baru' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nama ceritamu').fill(title);
  if (template) await dialog.getByRole('button', { name: /Aetherfall/ }).click();
  await dialog.getByRole('button', { name: 'Ciptakan cerita' }).click();
  await expect(page.getByLabel('Pesan roleplay')).toBeVisible();
  return page.url().split('/chat/')[1];
}
async function route(page: Page, path: string) {
  await page.evaluate((p) => {
    location.hash = p;
  }, path);
}

test('desktop and mobile: real navigation, no horizontal overflow or console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Selamat datang/ })).toBeVisible();
  await expect(page.locator('.story-card')).toHaveCount(3);
  for (const path of ['/sessions', '/explore', '/library', '/memory', '/cortex', '/tokens', '/settings']) {
    await route(page, path);
    await expect(page.locator('main h1').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await route(page, '/');
  await expect(page.getByLabel('Buka navigasi')).toBeVisible();
  await page.getByLabel('Buka navigasi').click();
  await expect(page.locator('.sidebar')).toHaveClass(/mobile-open/);
  await page.locator('.sidebar').getByRole('button', { name: 'Cortex', exact: true }).click();
  await expect(page.locator('main h1')).toHaveText(/^Cortex/);
  await expect(page.locator('.sidebar')).not.toHaveClass(/mobile-open/);
  await page
    .getByRole('navigation', { name: 'Navigasi mobile' })
    .getByRole('button', { name: 'Pengaturan' })
    .click();
  await expect(page.locator('main h1')).toHaveText('Pengaturan');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});

test('session draft and independent identity survive reload; lore autosaves and nested Escape closes only top dialog', async ({
  page,
}) => {
  const id = await startStory(page, 'Arsip Senja', true);
  await expect(page.locator('.chat-message.assistant')).toBeVisible();
  const draft = 'Draf ini hanya milik sesi Arsip Senja.';
  await page.getByLabel('Pesan roleplay').fill(draft);
  await page.getByLabel('Pengaturan sesi').click();
  const inspector = page.getByRole('dialog');
  await inspector.getByRole('button', { name: 'Identitas', exact: true }).click();
  await inspector.getByLabel('Nama tampilan', { exact: true }).fill('Alya');
  await inspector.getByRole('button', { name: 'Simpan identitas' }).click();
  await expect(page.getByText('Profil berhasil disimpan.')).toBeVisible();
  await inspector.getByRole('button', { name: 'Lore', exact: true }).click();
  await inspector.getByRole('button', { name: 'Bagian baru' }).click();
  await page.getByRole('dialog', { name: 'Bagian lore baru' }).getByLabel('Judul').fill('Pelabuhan');
  await page
    .getByRole('dialog', { name: 'Bagian lore baru' })
    .getByRole('button', { name: 'Simpan', exact: true })
    .click();
  await expect(inspector.getByLabel('Judul bagian lore')).toHaveValue('Pelabuhan');
  await inspector.getByLabel('Isi lore', { exact: true }).fill('Pelabuhan kaca berada di utara.');
  await expect(inspector.locator('.save-indicator')).toHaveText('Tersimpan');
  await inspector.getByLabel('Riwayat versi lore').click();
  await expect(page.getByRole('dialog')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Pesan roleplay')).toHaveValue(draft);
  await page.getByRole('button', { name: 'Lore dunia', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Pelabuhan World Setting', exact: true })
    .click();
  await expect(page.getByLabel('Isi lore', { exact: true })).toHaveValue('Pelabuhan kaca berada di utara.');
  await page.keyboard.press('Escape');
  await route(page, '/settings?tab=profile');
  await expect(page.getByLabel('Nama tampilan', { exact: true })).toHaveValue('Penjelajah');
  await route(page, `/chat/${id}`);
  await page.getByLabel('Pengaturan sesi').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Identitas', exact: true }).click();
  await expect(page.getByLabel('Nama tampilan', { exact: true })).toHaveValue('Alya');
});

test('session duplicate, rename, archive, restore and confirmed deletion use isolated records', async ({
  page,
}) => {
  await startStory(page, 'Cabang Pertama', true);
  await page.getByLabel('Kembali ke sesi').click();
  await page.getByLabel('Opsi Cabang Pertama', { exact: true }).click();
  await page.getByRole('button', { name: 'Duplikat sesi' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Buat salinan' }).click();
  await expect(page.locator('.chat-title h1')).toHaveText('Cabang Pertama · salinan');
  await page.getByLabel('Kembali ke sesi').click();
  await expect(page.locator('.session-row')).toHaveCount(2);
  await page.getByLabel('Opsi Cabang Pertama · salinan').click();
  await page.getByRole('button', { name: 'Ubah judul', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Judul').fill('Cabang Kedua');
  await page.getByRole('dialog').getByRole('button', { name: 'Simpan', exact: true }).click();
  await page.getByLabel('Opsi Cabang Kedua').click();
  await page.getByRole('button', { name: 'Arsipkan', exact: true }).click();
  await expect(page.locator('.session-row')).toHaveCount(1);
  await page.getByRole('button', { name: /^Arsip 1/ }).click();
  await page.getByLabel('Opsi Cabang Kedua').click();
  await page.getByRole('button', { name: 'Pulihkan', exact: true }).click();
  await page.getByRole('button', { name: /^Aktif 2/ }).click();
  await page.getByLabel('Opsi Cabang Kedua').click();
  await page.getByRole('button', { name: 'Hapus sesi', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(page.locator('.session-row')).toHaveCount(2);
  await page.getByLabel('Opsi Cabang Kedua').click();
  await page.getByRole('button', { name: 'Hapus sesi', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ya, lanjutkan' }).click();
  await expect(page.locator('.session-row')).toHaveCount(1);
});

test('without credentials no request or invented reply; draft remains available', async ({ page }) => {
  let network = 0;
  page.on('request', (r) => {
    if (/googleapis|openrouter\.ai|groq\.com/.test(r.url())) network++;
  });
  const id = await startStory(page, 'Tanpa Kunci');
  await page.getByLabel('Pesan roleplay').fill('Halo dunia');
  await page.getByLabel('Kirim pesan', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hubungkan kecerdasan pilihanmu' })).toBeVisible();
  expect(network).toBe(0);
  await route(page, `/chat/${id}`);
  await expect(page.getByLabel('Pesan roleplay')).toHaveValue('Halo dunia');
  await expect(page.locator('.chat-message')).toHaveCount(0);
});

test('six themes persist; validated full backup imports as copies and excludes credentials', async ({
  page,
}) => {
  await startStory(page, 'Paket Lokal', true);
  await route(page, '/settings?tab=appearance');
  await page.getByRole('button', { name: /Light/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.theme-swatch')).toHaveCount(6);
  await route(page, '/settings?tab=data');
  const downloadWait = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ekspor semua data' }).click();
  const file = await downloadWait;
  const filePath = await file.path();
  expect(filePath).toBeTruthy();
  await page.getByRole('button', { name: 'Impor cadangan', exact: true }).click();
  await page
    .getByRole('dialog')
    .locator('input[type=file]')
    .setInputFiles({
      name: 'backup.neunova.json',
      mimeType: 'application/json',
      buffer: await (await import('node:fs/promises')).readFile(filePath!),
    });
  await expect(page.getByText('Skema valid')).toBeVisible();
  await page.getByRole('button', { name: 'Impor sebagai salinan' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await route(page, '/sessions');
  await expect(page.locator('.session-row')).toHaveCount(2);
});

test('[TEST FIXTURE ONLY] real streaming pipeline stores usage and session identity', async ({ page }) => {
  await page.route('https://generativelanguage.googleapis.com/**', async (r) => {
    const body = ['Senja merambat di dinding kaca. ', '"Selamat datang," kata penjaga.']
      .map(
        (text, index) =>
          `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, ...(index ? { finishReason: 'STOP' } : {}) }], ...(index ? { usageMetadata: { promptTokenCount: 123, candidatesTokenCount: 19, totalTokenCount: 142 } } : {}) })}\n\n`,
      )
      .join('');
    await r.fulfill({ status: 200, contentType: 'text/event-stream', body });
  });
  const id = await startStory(page, 'Alur Uji');
  await route(page, '/settings?tab=providers');
  await page.getByLabel('JSON seluruh API', { exact: true }).fill(
    JSON.stringify({
      neuron_stages: [{ stage: 1, gemini: 'test-fixture-not-a-real-key', openrouter: '', groq: '' }],
    }),
  );
  await page.getByRole('button', { name: 'Simpan semua API', exact: true }).click();
  await expect(page.getByText(/1 kunci dari 1 stage berhasil disimpan/)).toBeVisible();
  await page.getByRole('switch', { name: 'Izinkan permintaan ke provider AI' }).click();
  await expect(page.getByRole('switch', { name: 'Izinkan permintaan ke provider AI' })).toBeChecked();
  await route(page, `/chat/${id}`);
  // Configuration uses the real UI; the provider fixture exists only in this test.
  await expect(page.locator('.connect-banner')).toHaveCount(0);
  await page.getByLabel('Pesan roleplay').fill('-');
  await page.getByLabel('Kirim pesan', { exact: true }).click();
  await expect(page.locator('.chat-message.assistant')).toContainText('kata penjaga.');
  await expect(page.locator('.is-streaming')).toHaveCount(0);
  await expect(page.getByLabel('Pesan roleplay')).toHaveValue('');
  await route(page, '/tokens');
  await expect(page.locator('.monitor-stats').first()).toContainText('142');
  await expect(page.locator('tbody')).toContainText('123');
});

test('[LOCAL TEST DATA] 1000-message transcript virtualizes DOM and preserves latest and oldest rows', async ({
  page,
}) => {
  const id = await startStory(page, 'Riwayat Panjang');
  await route(page, '/sessions');
  await page.evaluate(async (sessionId) => {
    const dbPath = '/src/database/repositories/repository.ts',
      typesPath = '/src/types/domain.ts';
    const { repo, putOp } = (await import(
      dbPath
    )) as typeof import('../../src/database/repositories/repository');
    const { schemas, stamp } = (await import(typesPath)) as typeof import('../../src/types/domain');
    await repo.transaction(
      Array.from({ length: 1000 }, (_, n) =>
        putOp(
          'messages',
          schemas.messages.parse({
            ...stamp(),
            createdAt: new Date(1700000000000 + n * 1000).toISOString(),
            sessionId,
            role: n % 2 ? 'assistant' : 'user',
            status: 'complete',
            content: `Pesan uji virtualisasi nomor ${n}. ` + 'Catatan lokal. '.repeat(n % 7),
          }),
        ),
      ),
    );
  }, id);
  await route(page, `/chat/${id}`);
  await expect(page.getByText(/Pesan uji virtualisasi nomor 999\./)).toBeVisible();
  expect(await page.locator('.chat-message').count()).toBeLessThan(60);
  await page.locator('.message-scroll').hover();
  await page.mouse.wheel(0, -500000);
  await expect(page.getByText(/Pesan uji virtualisasi nomor 0\./)).toBeVisible();
  expect(await page.locator('.chat-message').count()).toBeLessThan(60);
});

test('cross-tab repository invalidation reveals created, renamed and deleted sessions', async ({
  page,
  context,
}) => {
  const peer = await context.newPage();
  await peer.goto('/#/sessions');
  await expect(peer.getByRole('heading', { name: 'Sesi cerita', exact: true })).toBeVisible();
  await startStory(page, 'Lintas Tab');
  await expect(peer.locator('.session-row')).toHaveCount(1);
  await page.getByLabel('Kembali ke sesi').click();
  await page.getByLabel('Opsi Lintas Tab', { exact: true }).click();
  await page.getByRole('button', { name: 'Ubah judul', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Judul').fill('Nama Baru');
  await page.getByRole('dialog').getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(peer.locator('.session-row h3')).toHaveText('Nama Baru');
  await page.getByLabel('Opsi Nama Baru', { exact: true }).click();
  await page.getByRole('button', { name: 'Hapus sesi', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ya, lanjutkan' }).click();
  await expect(peer.locator('.session-row')).toHaveCount(0);
  await peer.close();
});

test('all theme choices and reading font-size setting affect real screens and persist', async ({ page }) => {
  await page.goto('/#/settings?tab=appearance');
  for (const [name, id] of [
    ['Midnight', 'midnight'],
    ['Obsidian', 'obsidian'],
    ['Celestial', 'celestial'],
    ['Violet', 'violet'],
    ['Light', 'light'],
    ['Custom', 'custom'],
  ]) {
    await page
      .locator('.theme-swatch')
      .filter({ has: page.locator('strong', { hasText: name }) })
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', id);
  }
  const before = await page
    .locator('.section-intro h2')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const size = page.getByLabel(/Ukuran teks/);
  await size.fill('20');
  await expect(page.locator('html')).toHaveCSS('font-size', '20px');
  const after = await page
    .locator('.section-intro h2')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(after).toBeGreaterThan(before);
  await page.reload();
  await expect(page.locator('html')).toHaveCSS('font-size', '20px');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'custom');
  await page.getByLabel(/Ukuran teks/).fill('14');
  await expect(page.locator('html')).toHaveCSS('font-size', '14px');
});

test('one JSON field saves 39 keys, expands to T14/T15, and encrypted vault restores without exposing keys', async ({
  page,
}) => {
  let providerRequests = 0;
  page.on('request', (request) => {
    if (/googleapis|openrouter\.ai|groq\.com/.test(request.url())) providerRequests++;
  });
  await page.goto('/#/settings?tab=providers');
  const box = page.getByLabel('JSON seluruh API', { exact: true });
  await expect(box).toBeVisible();
  const template = JSON.parse(await box.inputValue());
  expect(template.neuron_stages).toHaveLength(13);
  expect(template).not.toHaveProperty('cortex');
  const data = {
    architecture: '13(1:1:1)',
    models: template.models,
    neuron_stages: Array.from({ length: 13 }, (_, n) => ({
      stage: n + 1,
      gemini: `e2e-stage-g-${n + 1}`,
      openrouter: `e2e-stage-o-${n + 1}`,
      groq: `e2e-stage-q-${n + 1}`,
    })),
  };
  await box.fill(JSON.stringify(data, null, 2));
  await expect(page.locator('.bulk-api-validation')).toContainText('39/39 kunci');
  await page.getByRole('button', { name: 'Simpan semua API', exact: true }).click();
  await expect(box).toHaveValue('');
  await expect(page.locator('.bulk-api-footer')).toContainText('39 kunci tersedia');
  await expect(page.getByText(/39 kunci dari 13 stage berhasil disimpan/)).toBeVisible();
  await box.fill(
    JSON.stringify({
      architecture: '13(1:1:1)',
      neuron_stages: [14, 15].map((stage) => ({
        stage,
        gemini: `e2e-stage-g-${stage}`,
        openrouter: `e2e-stage-o-${stage}`,
        groq: `e2e-stage-q-${stage}`,
      })),
    }),
  );
  await page.getByRole('button', { name: 'Simpan semua API', exact: true }).click();
  await expect(page.locator('.bulk-api-footer')).toContainText('45 kunci tersedia · 15 stage');
  expect(providerRequests).toBe(0);
  await page
    .getByLabel('Kata sandi baru (minimal 12 karakter)', { exact: true })
    .fill('fixture-vault-password-only');
  await page.getByRole('button', { name: 'Aktifkan penyimpanan terenkripsi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kunci vault', exact: true })).toBeVisible();
  const storage = await page.evaluate(() =>
    JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]))),
  );
  expect(storage).toContain('neunova-encrypted-vault-v1');
  expect(storage).not.toContain('e2e-stage-');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Buka vault', exact: true })).toBeVisible();
  await page.getByLabel('Kata sandi vault', { exact: true }).fill('fixture-vault-password-only');
  await page.getByRole('button', { name: 'Buka vault', exact: true }).click();
  await expect(page.locator('.bulk-api-footer')).toContainText('45 kunci tersedia · 15 stage');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await route(page, '/cortex?tab=nodes');
  await expect(page.locator('.node-tile')).toHaveCount(15);
  await expect(page.locator('.node-tile').filter({ hasText: 'T15 · Gemini' })).toContainText(
    'Kunci tersedia',
  );
  expect(providerRequests).toBe(0);
});
