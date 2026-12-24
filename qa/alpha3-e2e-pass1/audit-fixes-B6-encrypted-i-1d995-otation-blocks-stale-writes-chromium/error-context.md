# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: audit-fixes.spec.ts >> B6 encrypted imports merge across tabs, including concurrent saves; password rotation blocks stale writes
- Location: tests/e2e/audit-fixes.spec.ts:199:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 7
+ Received  + 1

- Array [
-   1,
-   14,
-   15,
-   16,
-   17,
- ]
+ Array []
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - button "NeuNova Beranda" [ref=e5] [cursor=pointer]:
      - generic [ref=e10]:
        - text: NeuNova
        - generic [ref=e11]: YOUR STORY. ALIVE.
    - button "Ruang pribadiku Local workspace" [ref=e12] [cursor=pointer]:
      - generic [ref=e16]:
        - text: Ruang pribadiku
        - generic [ref=e17]: Local workspace
    - button "Cerita baru ⌘ N" [ref=e20] [cursor=pointer]:
      - generic [ref=e22]: Cerita baru
      - generic [ref=e23]: ⌘ N
    - navigation "Navigasi utama" [ref=e24]:
      - generic [ref=e25]: RUANG KREATIF
      - button "Beranda" [ref=e26] [cursor=pointer]
      - button "Sesi cerita" [ref=e31] [cursor=pointer]
      - button "Jelajahi" [ref=e36] [cursor=pointer]
      - button "Koleksi" [ref=e41] [cursor=pointer]
      - button "Memori" [ref=e45] [cursor=pointer]
      - generic [ref=e57]:
        - text: AI CORE
        - generic [ref=e58]: ✦
      - button "Cortex" [ref=e59] [cursor=pointer]
      - button "Token Monitor" [ref=e64] [cursor=pointer]
    - generic [ref=e68]:
      - button [ref=e69] [cursor=pointer]:
        - generic [ref=e73]:
          - text: Dunia milikmu.
          - strong [ref=e74]: Tersimpan di perangkatmu.
      - button "Pengaturan" [ref=e75] [cursor=pointer]
      - generic [ref=e81]:
        - button "P Penjelajah Biarkan imajinasi hidup" [ref=e82] [cursor=pointer]:
          - generic [ref=e83]: P
          - generic [ref=e84]:
            - strong [ref=e85]: Penjelajah
            - generic [ref=e86]: Biarkan imajinasi hidup
        - button "Lipat sidebar" [ref=e87] [cursor=pointer]
  - generic [ref=e91]:
    - banner [ref=e92]:
      - generic [ref=e93]:
        - generic [ref=e94]: Ruang kreatif
        - strong [ref=e97]: Pengaturan
      - generic [ref=e98]:
        - button "Cari di duniamu... K" [ref=e99] [cursor=pointer]:
          - generic [ref=e103]: Cari di duniamu...
          - generic [ref=e104]: K
        - button "Lokal & privat" [ref=e108] [cursor=pointer]
        - button "Panduan NeuNova" [ref=e110] [cursor=pointer]
    - main [ref=e113]:
      - generic [ref=e114]:
        - generic [ref=e116]:
          - generic [ref=e117]: SESUAI CARA KAMU BERCERITA
          - heading "Pengaturan" [level=1] [ref=e118]
          - paragraph [ref=e119]: Kendali penuh atas pengalaman, kecerdasan, dan data milikmu.
        - generic [ref=e120]:
          - navigation "Bagian pengaturan" [ref=e121]:
            - button "Profil & identitas" [ref=e122] [cursor=pointer]
            - button "Tampilan" [ref=e126] [cursor=pointer]
            - button "Provider AI" [ref=e133] [cursor=pointer]
            - button "Mesin & konfigurasi" [ref=e138] [cursor=pointer]
            - button "Data & cadangan" [ref=e140] [cursor=pointer]
            - button "Privasi & keamanan" [ref=e145] [cursor=pointer]
            - button "Tentang NeuNova" [ref=e148] [cursor=pointer]
            - generic [ref=e155]:
              - text: NeuNova
              - generic [ref=e156]: v0.1.0-alpha.2
          - generic [ref=e158]:
            - generic [ref=e159]:
              - generic [ref=e160]: TIGA PERAN, SATU CERITA
              - heading "Hubungkan kecerdasan pilihanmu" [level=2] [ref=e161]
              - paragraph [ref=e162]: Gemini menulis. OpenRouter merawat memori. Groq memahami konteks. Hanya tugas yang dibutuhkan yang dijalankan.
            - region "Semua API dalam satu kolom." [ref=e163]:
              - generic [ref=e164]:
                - generic [ref=e169]:
                  - generic [ref=e170]: SEKALI TEMPEL · SEMUA STAGE
                  - heading "Semua API dalam satu kolom." [level=3] [ref=e171]
                - generic [ref=e172]: Tanpa kunci Cortex
              - paragraph [ref=e173]:
                - text: Tempel JSON berisi seluruh kunci Gemini, OpenRouter, dan Groq. Mulai dari T1–T13 (39 kunci); tambahkan T14, T15, dan seterusnya di
                - code [ref=e174]: neuron_stages
                - text: kapan saja.
              - generic [ref=e175]:
                - generic [ref=e176]:
                  - generic [ref=e177]:
                    - generic [ref=e178]: Jumlah stage template
                    - spinbutton "Jumlah stage template" [ref=e179]: "13"
                  - button "Isi template kosong" [ref=e180] [cursor=pointer]
                - button "Tampilkan isi" [pressed] [ref=e184] [cursor=pointer]
              - generic [ref=e188]: JSON seluruh API
              - textbox "JSON seluruh API" [ref=e190]:
                - /placeholder: "Tempel JSON di sini…\n{\"neuron_stages\":[{\"stage\":1,\"gemini\":\"\",\"openrouter\":\"\",\"groq\":\"\"}]}"
              - paragraph [ref=e191]:
                - text: Kolom ini tidak disimpan sebagai draf. Setelah berhasil disimpan, isinya dikosongkan. Kunci kosong dan stage yang tidak disebut
                - strong [ref=e192]: tidak menghapus
                - text: kunci lama.
              - status [ref=e193]: 1 kunci dari 1 stage berhasil disimpan. Tidak ada permintaan provider yang dikirim.
              - generic [ref=e196]:
                - generic [ref=e197]: 5 kunci tersedia · 17 stage dikonfigurasi
                - generic [ref=e201]:
                  - button "Bersihkan kolom" [disabled] [ref=e202]
                  - button "Simpan semua API" [disabled] [ref=e206]
              - paragraph [ref=e211]: Kunci hanya masuk vault, bukan backup cerita atau GitHub. Di browser, aktifkan vault terenkripsi agar kunci bertahan setelah reload. Simpan JSON tidak menguji atau memakai kuota API.
            - generic [ref=e212]:
              - generic [ref=e213]:
                - strong [ref=e214]: Izinkan permintaan ke provider AI
                - paragraph [ref=e215]: Konteks terpilih, profil yang relevan, lore, dan memori dikirim langsung ke provider. Tidak ada server NeuNova di antaranya.
              - switch "Izinkan permintaan ke provider AI" [ref=e216] [cursor=pointer]
            - generic [ref=e218]: Di browser, kunci hanya bertahan selama aplikasi terbuka kecuali kamu mengaktifkan vault terenkripsi di bawah. Penyimpanan browser tidak setara Android Keystore.Tes model melakukan permintaan nyata dan dapat memakai kuota provider. ID default dapat tidak tersedia.
            - group [ref=e222]:
              - generic "Model, pengujian & pengaturan per provider" [ref=e223] [cursor=pointer]
              - option "T1 · kunci tersedia" [selected]
              - option "T2"
              - option "T3"
              - option "T4"
              - option "T5"
              - option "T6"
              - option "T7"
              - option "T8"
              - option "T9"
              - option "T10"
              - option "T11"
              - option "T12"
              - option "T13"
              - option "T14 · kunci tersedia"
              - option "T15 · kunci tersedia"
              - option "T16 · kunci tersedia"
              - option "T17 · kunci tersedia"
              - option "T1" [selected]
              - option "T2"
              - option "T3"
              - option "T4"
              - option "T5"
              - option "T6"
              - option "T7"
              - option "T8"
              - option "T9"
              - option "T10"
              - option "T11"
              - option "T12"
              - option "T13"
              - option "T14"
              - option "T15"
              - option "T16"
              - option "T17"
              - option "T1" [selected]
              - option "T2"
              - option "T3"
              - option "T4"
              - option "T5"
              - option "T6"
              - option "T7"
              - option "T8"
              - option "T9"
              - option "T10"
              - option "T11"
              - option "T12"
              - option "T13"
              - option "T14"
              - option "T15"
              - option "T16"
              - option "T17"
            - generic [ref=e224]:
              - heading "Vault browser" [level=3] [ref=e225]
              - paragraph [ref=e230]: AES-256-GCM + PBKDF2. Kata sandi tidak disimpan. Buka lagi setelah memuat ulang. Tidak melindungi dari XSS atau perangkat yang telah disusupi. Jika lupa kata sandi, kunci tidak dapat dipulihkan.
              - generic [ref=e231]:
                - generic [ref=e232]: Kata sandi baru (minimal 12 karakter)
                - textbox "Kata sandi baru (minimal 12 karakter)" [ref=e233]:
                  - /placeholder: Kata sandi vault lokal…
              - generic [ref=e234]:
                - button "Ganti kata sandi" [disabled] [ref=e235]
                - button "Kunci vault" [ref=e239] [cursor=pointer]
                - button "Hapus vault" [ref=e240] [cursor=pointer]
  - generic [ref=e241]:
    - generic [ref=e245]: Kunci tersimpan dalam vault terenkripsi.
    - button "Tutup notifikasi" [ref=e246] [cursor=pointer]
```

# Test source

```ts
  123 |           ),
  124 |         ),
  125 |       );
  126 |     },
  127 |     [a, b],
  128 |   );
  129 |   expect(contexts[0]).toContain('MEMORI_PRIVAT_0_long');
  130 |   expect(contexts[0]).toContain('MEMORI_PRIVAT_0_short');
  131 |   expect(contexts[0]).not.toContain('MEMORI_PRIVAT_1');
  132 |   expect(contexts[1]).not.toContain('MEMORI_PRIVAT_0');
  133 |   await page.reload();
  134 |   await page.getByRole('button', { name: 'Lore dunia', exact: true }).click();
  135 |   await expect(page.getByLabel('Isi lore', { exact: true })).toHaveValue('LORE_DIUBAH_DARI_B');
  136 |   await page.setViewportSize({ width: 390, height: 844 });
  137 |   await page.getByRole('button', { name: 'Kelola tautan', exact: true }).click();
  138 |   await expect(page.getByRole('dialog', { name: 'Tautan lore', exact: true })).toBeVisible();
  139 |   expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  140 |   await page.keyboard.press('Escape');
  141 |   await other.getByRole('button', { name: 'Kelola tautan', exact: true }).click();
  142 |   await other.getByRole('button', { name: 'Putus tautan sesi ini', exact: true }).click();
  143 |   await other
  144 |     .getByRole('dialog', { name: 'Putus tautan bagian ini?' })
  145 |     .getByRole('button', { name: 'Lanjutkan', exact: true })
  146 |     .click();
  147 |   await expect(other.locator('.lore-linkbar')).toContainText('Lore lokal');
  148 |   await page.getByLabel('Isi lore', { exact: true }).fill('HANYA_A_SETELAH_PUTUS');
  149 |   await expect.poll(async () => (await entries(page, a))[0].content).toBe('HANYA_A_SETELAH_PUTUS');
  150 |   expect((await entries(other, b))[0].content).toBe('LORE_DIUBAH_DARI_B');
  151 |   expect(requests).toBe(0);
  152 |   expect(errors).toEqual([]);
  153 | });
  154 | 
  155 | test('B5 clean editors refresh across tabs; dirty editors expose conflicts and save a separate local draft', async ({
  156 |   page,
  157 |   context,
  158 | }) => {
  159 |   const id = await story(page, 'Konflik lore');
  160 |   await createLore(page, id, 'ORIGINAL');
  161 |   const other = await context.newPage();
  162 |   await openLore(other, id);
  163 |   await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('ORIGINAL');
  164 |   await page.getByLabel('Isi lore', { exact: true }).fill('NEW_FROM_A');
  165 |   await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('NEW_FROM_A');
  166 |   // Hold only the editor's debounce, representing a slow/paused tab, not application source changes.
  167 |   await other.evaluate(() => {
  168 |     const original = window.setTimeout.bind(window);
  169 |     window.setTimeout = ((callback: TimerHandler, delay?: number, ...args: unknown[]) =>
  170 |       original(callback, delay === 650 ? 5000 : delay, ...args)) as typeof window.setTimeout;
  171 |   });
  172 |   await other.getByLabel('Isi lore', { exact: true }).fill('B_UNSAVED_DRAFT');
  173 |   await page.getByLabel('Isi lore', { exact: true }).fill('LATEST_SAVED_A');
  174 |   await expect(other.locator('.lore-conflict')).toBeVisible();
  175 |   await expect(other.getByLabel('Isi lore', { exact: true })).toHaveValue('B_UNSAVED_DRAFT');
  176 |   expect((await entries(page, id))[0].content).toBe('LATEST_SAVED_A');
  177 |   await other.getByRole('button', { name: 'Simpan draf sebagai bagian baru', exact: true }).click();
  178 |   await expect(other.getByLabel('Judul bagian lore')).toHaveValue('Aturan pelabuhan · draf');
  179 |   const saved = await entries(page, id);
  180 |   expect(saved).toHaveLength(2);
  181 |   expect(saved.map((e) => e.content).sort()).toEqual(['B_UNSAVED_DRAFT', 'LATEST_SAVED_A']);
  182 |   expect(saved.every((e) => !e.linkId)).toBe(true);
  183 |   // A stale deletion request archives the actual latest record, not the caller's old snapshot.
  184 |   const preserved = await page.evaluate(async (sessionId) => {
  185 |     const db = '/src/database/repositories/repository.ts',
  186 |       engine = '/src/lore/engine.ts';
  187 |     const { repo } = (await import(db)) as typeof import('../../src/database/repositories/repository');
  188 |     const { removeLore } = (await import(engine)) as typeof import('../../src/lore/engine');
  189 |     const current = (await repo.forSession('lore_entries', sessionId)).find(
  190 |       (e) => e.title === 'Aturan pelabuhan',
  191 |     )!;
  192 |     await removeLore({ ...current, content: 'OLD_EDITOR_SNAPSHOT', version: 1 });
  193 |     return (await repo.forSession('lore_versions', sessionId)).find((v) => v.reason === 'Sebelum penghapusan')
  194 |       ?.content;
  195 |   }, id);
  196 |   expect(preserved).toBe('LATEST_SAVED_A');
  197 | });
  198 | 
  199 | test('B6 encrypted imports merge across tabs, including concurrent saves; password rotation blocks stale writes', async ({
  200 |   page,
  201 |   context,
  202 | }) => {
  203 |   let requests = 0;
  204 |   context.on('request', (r) => {
  205 |     if (/googleapis|openrouter\.ai|groq\.com/.test(r.url())) requests++;
  206 |   });
  207 |   await page.goto('/#/settings?tab=providers');
  208 |   await bulk(page, 1);
  209 |   await page
  210 |     .getByLabel('Kata sandi baru (minimal 12 karakter)', { exact: true })
  211 |     .fill('e2e-audit-vault-password');
  212 |   await page.getByRole('button', { name: 'Aktifkan penyimpanan terenkripsi', exact: true }).click();
  213 |   await expect(page.getByRole('button', { name: 'Kunci vault', exact: true })).toBeVisible();
  214 |   const other = await context.newPage();
  215 |   await other.goto('/#/settings?tab=providers');
  216 |   await unlock(other);
  217 |   await bulk(page, 14);
  218 |   await bulk(other, 15);
  219 |   await Promise.all([bulk(page, 16), bulk(other, 17)]);
  220 |   const fresh = await context.newPage();
  221 |   await fresh.goto('/#/settings?tab=providers');
  222 |   await unlock(fresh);
> 223 |   expect(await stages(fresh)).toEqual([1, 14, 15, 16, 17]);
      |                               ^ Error: expect(received).toEqual(expected) // deep equality
  224 |   expect(await stages(page)).toEqual([1, 14, 15, 16, 17]);
  225 |   await page
  226 |     .getByLabel('Kata sandi baru (minimal 12 karakter)', { exact: true })
  227 |     .fill('e2e-audit-rotated-password');
  228 |   await page.getByRole('button', { name: 'Ganti kata sandi', exact: true }).click();
  229 |   await expect(other.getByRole('button', { name: 'Buka vault', exact: true })).toBeVisible();
  230 |   const rejected = await other.evaluate(async () => {
  231 |     const path = '/src/core/security/vault.ts';
  232 |     const { vault } = (await import(path)) as typeof import('../../src/core/security/vault');
  233 |     try {
  234 |       await vault.setStage('gemini', 18, 'e2e-audit-stale-fixture');
  235 |       return false;
  236 |     } catch {
  237 |       return true;
  238 |     }
  239 |   });
  240 |   expect(rejected).toBe(true);
  241 |   await unlock(other, 'e2e-audit-rotated-password');
  242 |   expect(await stages(other)).toEqual([1, 14, 15, 16, 17]);
  243 |   expect(await other.evaluate(() => localStorage.getItem('neunova-encrypted-vault-v1'))).not.toContain(
  244 |     'e2e-audit-stage-',
  245 |   );
  246 |   expect(requests).toBe(0);
  247 | });
  248 | 
  249 | test('B2 regeneration without a key keeps the reply; startup drops interrupted replacement only', async ({
  250 |   page,
  251 | }) => {
  252 |   const id = await story(page, 'Regenerasi aman');
  253 |   const assistantId = await page.evaluate(async (sessionId) => {
  254 |     const db = '/src/database/repositories/repository.ts',
  255 |       types = '/src/types/domain.ts';
  256 |     const { repo, putOp } = (await import(db)) as typeof import('../../src/database/repositories/repository');
  257 |     const { schemas, stamp } = (await import(types)) as typeof import('../../src/types/domain');
  258 |     const user = schemas.messages.parse({
  259 |       ...stamp(),
  260 |       sessionId,
  261 |       role: 'user',
  262 |       content: 'Halo penjaga.',
  263 |       status: 'complete',
  264 |       createdAt: '2025-01-01T00:00:00.000Z',
  265 |     });
  266 |     const assistant = schemas.messages.parse({
  267 |       ...stamp(),
  268 |       sessionId,
  269 |       role: 'assistant',
  270 |       content: 'JAWABAN_LAMA_TETAP_ADA',
  271 |       status: 'complete',
  272 |       replyTo: user.id,
  273 |       createdAt: '2025-01-01T00:00:01.000Z',
  274 |     });
  275 |     const s = (await repo.get('sessions', sessionId))!;
  276 |     await repo.transaction([
  277 |       putOp('messages', user),
  278 |       putOp('messages', assistant),
  279 |       putOp('sessions', { ...s, completedRounds: 1 }),
  280 |     ]);
  281 |     return assistant.id;
  282 |   }, id);
  283 |   await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  284 |   await page.getByLabel('Buat ulang respons', { exact: true }).click();
  285 |   await expect(page.locator('.toast.error')).toBeVisible();
  286 |   await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  287 |   await page.evaluate(
  288 |     async ({ sessionId, originalId }) => {
  289 |       const db = '/src/database/repositories/repository.ts',
  290 |         types = '/src/types/domain.ts';
  291 |       const { repo } = (await import(db)) as typeof import('../../src/database/repositories/repository');
  292 |       const { schemas, stamp } = (await import(types)) as typeof import('../../src/types/domain');
  293 |       const original = (await repo.get('messages', originalId, sessionId))!;
  294 |       await repo.put(
  295 |         'messages',
  296 |         schemas.messages.parse({
  297 |           ...stamp(),
  298 |           sessionId,
  299 |           role: 'assistant',
  300 |           content: 'UNFINISHED_REPLACEMENT',
  301 |           status: 'streaming',
  302 |           replyTo: original.replyTo,
  303 |           replacesId: originalId,
  304 |         }),
  305 |       );
  306 |     },
  307 |     { sessionId: id, originalId: assistantId },
  308 |   );
  309 |   await page.reload();
  310 |   await expect(page.locator('.chat-message.assistant')).toHaveCount(1);
  311 |   await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  312 | });
  313 | 
```