# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: audit-fixes.spec.ts >> manual lore links sync both ways, survive reload and detach without sharing either memory layer
- Location: tests/e2e/audit-fixes.spec.ts:50:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('dialog', { name: 'Putus tautan bagian ini?' }).getByRole('button', { name: 'Ya, lanjutkan' })

```

# Page snapshot

```yaml
- generic [ref=f3e1]:
  - generic [ref=f3e3]:
    - complementary [ref=f3e4]:
      - button "NeuNova Beranda" [ref=f3e5] [cursor=pointer]:
        - generic [ref=f3e10]:
          - text: NeuNova
          - generic [ref=f3e11]: YOUR STORY. ALIVE.
      - button "Ruang pribadiku Local workspace" [ref=f3e12] [cursor=pointer]:
        - generic [ref=f3e16]:
          - text: Ruang pribadiku
          - generic [ref=f3e17]: Local workspace
      - button "Cerita baru ⌘ N" [ref=f3e20] [cursor=pointer]:
        - generic [ref=f3e22]: Cerita baru
        - generic [ref=f3e23]: ⌘ N
      - navigation "Navigasi utama" [ref=f3e24]:
        - generic [ref=f3e25]: RUANG KREATIF
        - button "Beranda" [ref=f3e26] [cursor=pointer]
        - button "Sesi cerita 3" [ref=f3e31] [cursor=pointer]:
          - generic [ref=f3e35]: Sesi cerita
          - generic [ref=f3e36]: "3"
        - button "Jelajahi" [ref=f3e37] [cursor=pointer]
        - button "Koleksi" [ref=f3e42] [cursor=pointer]
        - button "Memori" [ref=f3e46] [cursor=pointer]
        - generic [ref=f3e58]:
          - text: AI CORE
          - generic [ref=f3e59]: ✦
        - button "Cortex" [ref=f3e60] [cursor=pointer]
        - button "Token Monitor" [ref=f3e65] [cursor=pointer]
      - generic [ref=f3e69]:
        - button [ref=f3e70] [cursor=pointer]:
          - generic [ref=f3e74]:
            - text: Dunia milikmu.
            - strong [ref=f3e75]: Tersimpan di perangkatmu.
        - button "Pengaturan" [ref=f3e76] [cursor=pointer]
        - generic [ref=f3e82]:
          - button "P Penjelajah Biarkan imajinasi hidup" [ref=f3e83] [cursor=pointer]:
            - generic [ref=f3e84]: P
            - generic [ref=f3e85]:
              - strong [ref=f3e86]: Penjelajah
              - generic [ref=f3e87]: Biarkan imajinasi hidup
          - button "Lipat sidebar" [ref=f3e88] [cursor=pointer]
    - generic [ref=f3e92]:
      - banner [ref=f3e93]:
        - generic [ref=f3e94]:
          - button "Buka navigasi" [ref=f3e95] [cursor=pointer]
          - strong [ref=f3e97]: Sesi cerita
        - generic [ref=f3e98]:
          - button [ref=f3e99] [cursor=pointer]
          - button "Lokal & privat" [ref=f3e104] [cursor=pointer]
      - main [ref=f3e106]:
        - generic [ref=f3e107]:
          - generic [ref=f3e108]:
            - button "Kembali ke sesi" [ref=f3e109] [cursor=pointer]
            - generic [ref=f3e112]:
              - heading "Pelabuhan A" [level=1] [ref=f3e113]
              - generic [ref=f3e114]:
                - text: Tersimpan lokal
                - generic [ref=f3e116]: ·
                - text: Original
            - generic [ref=f3e117]:
              - button [ref=f3e118] [cursor=pointer]
              - button [ref=f3e121] [cursor=pointer]
              - button "Pengaturan sesi" [ref=f3e132] [cursor=pointer]
          - generic [ref=f3e135]:
            - generic [ref=f3e136]:
              - generic [ref=f3e137]:
                - generic [ref=f3e138]: AWAL DARI SEBUAH CERITA
                - generic [ref=f3e140]:
                  - generic [ref=f3e141]: Original
                  - heading "Pelabuhan A" [level=2] [ref=f3e142]
                  - paragraph [ref=f3e143]: Sebuah dunia yang menunggu untuk kamu bentuk.
                - generic [ref=f3e144]: Kamu adalah penulis dari setiap keputusanmu.
              - generic [ref=f3e147]:
                - generic "Riwayat percakapan"
                - generic [ref=f3e148]:
                  - heading "Kalimat pertama adalah milikmu." [level=3] [ref=f3e151]
                  - paragraph [ref=f3e152]: Tetapkan suasana, perkenalkan karaktermu, atau biarkan narator membuka adegan.
                  - generic [ref=f3e153]:
                    - button "Mulai dengan sebuah misteri" [ref=f3e154] [cursor=pointer]
                    - button "Bentuk karakter terlebih dahulu" [ref=f3e157] [cursor=pointer]
            - generic [ref=f3e159]:
              - generic [ref=f3e160]:
                - generic [ref=f3e164]: Hubungkan Gemini untuk menghidupkan percakapan.
                - button "Atur provider" [ref=f3e165] [cursor=pointer]
              - generic [ref=f3e168]:
                - textbox "Pesan roleplay" [ref=f3e169]:
                  - /placeholder: Apa yang kamu katakan atau lakukan?
                - generic [ref=f3e170]:
                  - generic [ref=f3e171]:
                    - button "Tambahkan konteks lore" [ref=f3e172] [cursor=pointer]
                    - button "Roleplay" [ref=f3e176] [cursor=pointer]
                    - button "Konteks" [ref=f3e179] [cursor=pointer]
                  - generic [ref=f3e184]:
                    - generic [ref=f3e185]:
                      - generic [ref=f3e186]: ✦
                      - text: Gemini
                    - button "Kirim pesan" [disabled] [ref=f3e187]
              - generic [ref=f3e190]: Kamu mengendalikan karaktermu. Selalu.
    - navigation "Navigasi mobile" [ref=f3e192]:
      - button "Beranda" [ref=f3e193] [cursor=pointer]
      - button "Sesi" [ref=f3e198] [cursor=pointer]
      - button "Jelajahi" [ref=f3e203] [cursor=pointer]
      - button "Koleksi" [ref=f3e208] [cursor=pointer]
      - button "Pengaturan" [ref=f3e212] [cursor=pointer]
  - dialog "Pelabuhan A" [ref=f3e218]:
    - generic [ref=f3e219]:
      - generic [ref=f3e220]:
        - heading "Pelabuhan A" [level=2] [ref=f3e221]
        - paragraph [ref=f3e222]: Memori dan data cerita khusus sesi ini. Hanya lore yang kamu tautkan manual yang tersinkron.
      - button "Tutup dialog" [ref=f3e223] [cursor=pointer]
    - generic [ref=f3e227]:
      - button "Lore" [ref=f3e228] [cursor=pointer]
      - button "Memori" [ref=f3e231] [cursor=pointer]
      - button "Karakter" [ref=f3e242] [cursor=pointer]
      - button "Dunia" [ref=f3e248] [cursor=pointer]
      - button "Penceritaan" [ref=f3e254] [cursor=pointer]
      - button "Identitas" [ref=f3e256] [cursor=pointer]
      - button "AI sesi" [ref=f3e260] [cursor=pointer]
    - generic [ref=f3e265]:
      - generic [ref=f3e266]:
        - heading "Lore dunia 1 bagian" [level=3] [ref=f3e267]:
          - text: Lore dunia
          - generic [ref=f3e270]: 1 bagian
        - generic [ref=f3e271]:
          - button "Impor bagian lore" [ref=f3e272] [cursor=pointer]
          - button "Ekspor lore" [ref=f3e276] [cursor=pointer]
          - button "Bagian lore terhapus" [ref=f3e280] [cursor=pointer]
          - button "Bagian baru" [ref=f3e285] [cursor=pointer]
      - generic [ref=f3e287]:
        - complementary [ref=f3e288]:
          - textbox "Cari bagian lore" [ref=f3e293]:
            - /placeholder: Cari bagian…
          - button "Aturan pelabuhan World Setting" [ref=f3e294] [cursor=pointer]:
            - strong [ref=f3e298]: Aturan pelabuhan
            - generic [ref=f3e299]: World Setting
          - button "Kategori baru" [ref=f3e300] [cursor=pointer]
        - generic [ref=f3e302]:
          - generic [ref=f3e303]:
            - generic [ref=f3e304]: Tersimpan
            - generic [ref=f3e307]:
              - button "Urungkan" [disabled] [ref=f3e308]
              - button "Ulangi" [disabled] [ref=f3e312]
              - button "Cari dan ganti" [ref=f3e316] [cursor=pointer]
              - button "Riwayat versi lore" [ref=f3e320] [cursor=pointer]
              - button "Hapus bagian lore" [ref=f3e325] [cursor=pointer]
          - generic [ref=f3e329]:
            - generic [ref=f3e330]: Lore tertaut · 2 percakapan
            - button "Kelola tautan" [active] [ref=f3e334] [cursor=pointer]
          - paragraph [ref=f3e338]: "Perubahan bagian ini tersinkron ke: Pelabuhan B. Memori tetap terpisah."
          - textbox "Judul bagian lore" [ref=f3e339]: Aturan pelabuhan
          - generic [ref=f3e340]:
            - combobox "Kategori lore" [ref=f3e341] [cursor=pointer]:
              - option "Relationships"
              - option "Timeline"
              - option "World Setting" [selected]
              - option "Locations"
              - option "Factions"
              - option "History"
              - option "Events"
              - option "Special Rules"
              - option "Core Instructions"
              - option "Characters"
            - generic [ref=f3e342]:
              - checkbox "Selalu sertakan" [ref=f3e343] [cursor=pointer]
              - text: Selalu sertakan
          - textbox "Isi lore" [ref=f3e346]:
            - /placeholder: Tuliskan pengetahuan dunia, aturan, atau detail yang perlu diingat narator…
            - text: LORE_DIUBAH_DARI_B
          - generic [ref=f3e347]:
            - generic [ref=f3e348]: Kata kunci pengambilan konteks
            - textbox "Kata kunci pengambilan konteks Pisahkan koma. Aturan wajib tetap dibawa meski tidak ada kecocokan." [ref=f3e349]
            - generic [ref=f3e350]: Pisahkan koma. Aturan wajib tetap dibawa meski tidak ada kecocokan.
          - generic [ref=f3e351]:
            - generic [ref=f3e352]: 18 / 54.000 karakter
            - generic [ref=f3e353]: 53.982 tersisa
```

# Test source

```ts
  1   | import { test, expect, type Page } from '@playwright/test';
  2   | import type { LoreEntry } from '../../src/types/domain';
  3   | async function story(page: Page, title: string) {
  4   |   await page.goto('/');
  5   |   await page.locator('.heading-actions').getByRole('button',{name:'Cerita baru'}).click();
  6   |   await page.getByRole('dialog').getByLabel('Nama ceritamu').fill(title);
  7   |   await page.getByRole('dialog').getByRole('button',{name:'Ciptakan cerita'}).click();
  8   |   await expect(page.getByLabel('Pesan roleplay')).toBeVisible();
  9   |   return page.url().split('/chat/')[1];
  10  | }
  11  | async function openLore(page: Page, sessionId: string) {
  12  |   await page.goto(`/#/chat/${sessionId}`);
  13  |   await page.getByRole('button',{name:'Lore dunia',exact:true}).click();
  14  |   await expect(page.getByRole('dialog')).toBeVisible();
  15  | }
  16  | async function entries(page: Page, sessionId: string): Promise<LoreEntry[]> {
  17  |   return page.evaluate(async id=>{
  18  |     const path='/src/database/repositories/repository.ts';
  19  |     const {repo}=await import(path) as typeof import('../../src/database/repositories/repository');
  20  |     return repo.forSession('lore_entries',id);
  21  |   },sessionId);
  22  | }
  23  | async function createLore(page: Page, sessionId: string, content: string) {
  24  |   await openLore(page,sessionId);
  25  |   await page.getByRole('dialog').getByRole('button',{name:'Bagian baru'}).click();
  26  |   const dialog=page.getByRole('dialog',{name:'Bagian lore baru'});
  27  |   await dialog.getByLabel('Judul').fill('Aturan pelabuhan');
  28  |   await dialog.getByRole('button',{name:'Simpan',exact:true}).click();
  29  |   await page.getByLabel('Isi lore',{exact:true}).fill(content);
  30  |   await expect.poll(async()=>(await entries(page,sessionId))[0]?.content).toBe(content);
  31  | }
  32  | async function bulk(page: Page, stage: number) {
  33  |   await page.getByLabel('JSON seluruh API',{exact:true}).fill(JSON.stringify({neuron_stages:[{stage,gemini:`e2e-audit-stage-${stage}-fixture-only`,openrouter:'',groq:''}]}));
  34  |   await page.getByRole('button',{name:'Simpan semua API',exact:true}).click();
  35  |   await expect(page.getByLabel('JSON seluruh API',{exact:true})).toHaveValue('');
  36  | }
  37  | async function stages(page: Page) {
  38  |   return page.evaluate(async()=>{
  39  |     const path='/src/core/security/vault.ts';
  40  |     const {vault}=await import(path) as typeof import('../../src/core/security/vault');
  41  |     return vault.stageNumbers('gemini');
  42  |   });
  43  | }
  44  | async function unlock(page: Page, password='e2e-audit-vault-password') {
  45  |   await page.getByLabel('Kata sandi vault',{exact:true}).fill(password);
  46  |   await page.getByRole('button',{name:'Buka vault',exact:true}).click();
  47  |   await expect(page.getByRole('button',{name:'Kunci vault',exact:true})).toBeVisible();
  48  | }
  49  | 
  50  | test('manual lore links sync both ways, survive reload and detach without sharing either memory layer', async({page,context})=>{
  51  |   let requests=0; const errors:string[]=[];
  52  |   context.on('request',r=>{if(/googleapis|openrouter\.ai|groq\.com/.test(r.url())) requests++;});
  53  |   page.on('pageerror',e=>errors.push(e.message));
  54  |   const a=await story(page,'Pelabuhan A'),b=await story(page,'Pelabuhan B'),c=await story(page,'Percakapan C');
  55  |   await createLore(page,a,'LORE_PILIHAN_BERSAMA');
  56  |   await page.evaluate(async ids=>{
  57  |     const db='/src/database/repositories/repository.ts',types='/src/types/domain.ts';
  58  |     const {repo}=await import(db) as typeof import('../../src/database/repositories/repository');
  59  |     const {schemas,stamp}=await import(types) as typeof import('../../src/types/domain');
  60  |     for(const [index,id] of ids.entries()) for(const layer of ['long','short'] as const)
  61  |       await repo.put(layer==='long'?'long_memories':'short_memories',schemas.long_memories.parse({...stamp(),sessionId:id,layer,content:`MEMORI_PRIVAT_${index}_${layer}`,confidence:1,sourceType:'confirmed'}));
  62  |   },[a,b]);
  63  |   await page.getByRole('button',{name:'Tautkan lore',exact:true}).click();
  64  |   const links=page.getByRole('dialog',{name:'Tautan lore',exact:true});
  65  |   await links.getByLabel('Tautkan ke Pelabuhan B',{exact:true}).check();
  66  |   await links.getByRole('button',{name:'Tautkan ke 1 percakapan',exact:true}).click();
  67  |   await expect(links).toHaveCount(0);
  68  |   await expect(page.locator('.lore-linkbar')).toContainText('2 percakapan');
  69  |   expect(await entries(page,c)).toHaveLength(0);
  70  |   const [source]=await entries(page,a),[copy]=await entries(page,b);
  71  |   expect(copy.linkId).toBe(source.linkId); expect(copy.id).not.toBe(source.id);
  72  |   const other=await context.newPage(); other.on('pageerror',e=>errors.push(e.message));
  73  |   await openLore(other,b);
  74  |   await expect(other.getByLabel('Isi lore',{exact:true})).toHaveValue('LORE_PILIHAN_BERSAMA');
  75  |   await other.getByLabel('Isi lore',{exact:true}).fill('LORE_DIUBAH_DARI_B');
  76  |   await expect(page.getByLabel('Isi lore',{exact:true})).toHaveValue('LORE_DIUBAH_DARI_B');
  77  |   const contexts=await page.evaluate(async ids=>{
  78  |     const db='/src/database/repositories/repository.ts', builder='/src/ai/context/builder.ts',defaults='/src/types/defaults.ts';
  79  |     const {repo}=await import(db) as typeof import('../../src/database/repositories/repository');
  80  |     const {buildContext}=await import(builder) as typeof import('../../src/ai/context/builder');
  81  |     const {defaultSettings}=await import(defaults) as typeof import('../../src/types/defaults');
  82  |     return Promise.all(ids.map(async id=>JSON.stringify(await buildContext((await repo.get('sessions',id))!,'LORE_DIUBAH_DARI_B',defaultSettings().engine))));
  83  |   },[a,b]);
  84  |   expect(contexts[0]).toContain('MEMORI_PRIVAT_0_long'); expect(contexts[0]).toContain('MEMORI_PRIVAT_0_short');
  85  |   expect(contexts[0]).not.toContain('MEMORI_PRIVAT_1'); expect(contexts[1]).not.toContain('MEMORI_PRIVAT_0');
  86  |   await page.reload(); await page.getByRole('button',{name:'Lore dunia',exact:true}).click();
  87  |   await expect(page.getByLabel('Isi lore',{exact:true})).toHaveValue('LORE_DIUBAH_DARI_B');
  88  |   await page.setViewportSize({width:390,height:844});
  89  |   await page.getByRole('button',{name:'Kelola tautan',exact:true}).click();
  90  |   await expect(page.getByRole('dialog',{name:'Tautan lore',exact:true})).toBeVisible();
  91  |   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  92  |   await page.keyboard.press('Escape');
  93  |   await other.getByRole('button',{name:'Kelola tautan',exact:true}).click();
  94  |   await other.getByRole('button',{name:'Putus tautan sesi ini',exact:true}).click();
> 95  |   await other.getByRole('dialog',{name:'Putus tautan bagian ini?'}).getByRole('button',{name:'Ya, lanjutkan'}).click();
      |                                                                                                                ^ Error: locator.click: Test timeout of 30000ms exceeded.
  96  |   await expect(other.locator('.lore-linkbar')).toContainText('Lore lokal');
  97  |   await page.getByLabel('Isi lore',{exact:true}).fill('HANYA_A_SETELAH_PUTUS');
  98  |   await expect.poll(async()=>(await entries(page,a))[0].content).toBe('HANYA_A_SETELAH_PUTUS');
  99  |   expect((await entries(other,b))[0].content).toBe('LORE_DIUBAH_DARI_B');
  100 |   expect(requests).toBe(0); expect(errors).toEqual([]);
  101 | });
  102 | 
  103 | test('B5 clean editors refresh across tabs; dirty editors expose conflicts and save a separate local draft', async({page,context})=>{
  104 |   const id=await story(page,'Konflik lore');
  105 |   await createLore(page,id,'ORIGINAL');
  106 |   const other=await context.newPage(); await openLore(other,id);
  107 |   await expect(other.getByLabel('Isi lore',{exact:true})).toHaveValue('ORIGINAL');
  108 |   await page.getByLabel('Isi lore',{exact:true}).fill('NEW_FROM_A');
  109 |   await expect(other.getByLabel('Isi lore',{exact:true})).toHaveValue('NEW_FROM_A');
  110 |   // Hold only the editor's debounce, representing a slow/paused tab, not application source changes.
  111 |   await other.evaluate(()=>{
  112 |     const original=window.setTimeout.bind(window);
  113 |     window.setTimeout=((callback:TimerHandler,delay?:number,...args:unknown[])=>original(callback,delay===650?5000:delay,...args)) as typeof window.setTimeout;
  114 |   });
  115 |   await other.getByLabel('Isi lore',{exact:true}).fill('B_UNSAVED_DRAFT');
  116 |   await page.getByLabel('Isi lore',{exact:true}).fill('LATEST_SAVED_A');
  117 |   await expect(other.locator('.lore-conflict')).toBeVisible();
  118 |   await expect(other.getByLabel('Isi lore',{exact:true})).toHaveValue('B_UNSAVED_DRAFT');
  119 |   expect((await entries(page,id))[0].content).toBe('LATEST_SAVED_A');
  120 |   await other.getByRole('button',{name:'Simpan draf sebagai bagian baru',exact:true}).click();
  121 |   await expect(other.getByLabel('Judul bagian lore')).toHaveValue('Aturan pelabuhan · draf');
  122 |   const saved=await entries(page,id);
  123 |   expect(saved).toHaveLength(2);
  124 |   expect(saved.map(e=>e.content).sort()).toEqual(['B_UNSAVED_DRAFT','LATEST_SAVED_A']);
  125 |   expect(saved.every(e=>!e.linkId)).toBe(true);
  126 |   // A stale deletion request archives the actual latest record, not the caller's old snapshot.
  127 |   const preserved=await page.evaluate(async sessionId=>{
  128 |     const db='/src/database/repositories/repository.ts',engine='/src/lore/engine.ts';
  129 |     const {repo}=await import(db) as typeof import('../../src/database/repositories/repository');
  130 |     const {removeLore}=await import(engine) as typeof import('../../src/lore/engine');
  131 |     const current=(await repo.forSession('lore_entries',sessionId)).find(e=>e.title==='Aturan pelabuhan')!;
  132 |     await removeLore({...current,content:'OLD_EDITOR_SNAPSHOT',version:1});
  133 |     return (await repo.forSession('lore_versions',sessionId)).find(v=>v.reason==='Sebelum penghapusan')?.content;
  134 |   },id);
  135 |   expect(preserved).toBe('LATEST_SAVED_A');
  136 | });
  137 | 
  138 | test('B6 encrypted imports merge across tabs, including concurrent saves; password rotation blocks stale writes', async({page,context})=>{
  139 |   let requests=0;
  140 |   context.on('request',r=>{if(/googleapis|openrouter\.ai|groq\.com/.test(r.url())) requests++;});
  141 |   await page.goto('/#/settings?tab=providers');
  142 |   await bulk(page,1);
  143 |   await page.getByLabel('Kata sandi baru (minimal 12 karakter)',{exact:true}).fill('e2e-audit-vault-password');
  144 |   await page.getByRole('button',{name:'Aktifkan penyimpanan terenkripsi',exact:true}).click();
  145 |   await expect(page.getByRole('button',{name:'Kunci vault',exact:true})).toBeVisible();
  146 |   const other=await context.newPage(); await other.goto('/#/settings?tab=providers'); await unlock(other);
  147 |   await bulk(page,14); await bulk(other,15);
  148 |   await Promise.all([bulk(page,16),bulk(other,17)]);
  149 |   const fresh=await context.newPage(); await fresh.goto('/#/settings?tab=providers'); await unlock(fresh);
  150 |   expect(await stages(fresh)).toEqual([1,14,15,16,17]);
  151 |   expect(await stages(page)).toEqual([1,14,15,16,17]);
  152 |   await page.getByLabel('Kata sandi baru (minimal 12 karakter)',{exact:true}).fill('e2e-audit-rotated-password');
  153 |   await page.getByRole('button',{name:'Ganti kata sandi',exact:true}).click();
  154 |   await expect(other.getByRole('button',{name:'Buka vault',exact:true})).toBeVisible();
  155 |   const rejected=await other.evaluate(async()=>{
  156 |     const path='/src/core/security/vault.ts';
  157 |     const {vault}=await import(path) as typeof import('../../src/core/security/vault');
  158 |     try { await vault.setStage('gemini',18,'e2e-audit-stale-fixture'); return false; } catch { return true; }
  159 |   });
  160 |   expect(rejected).toBe(true);
  161 |   await unlock(other,'e2e-audit-rotated-password');
  162 |   expect(await stages(other)).toEqual([1,14,15,16,17]);
  163 |   expect(await other.evaluate(()=>localStorage.getItem('neunova-encrypted-vault-v1'))).not.toContain('e2e-audit-stage-');
  164 |   expect(requests).toBe(0);
  165 | });
  166 | 
  167 | test('B2 regeneration without a key keeps the reply; startup drops interrupted replacement only', async({page})=>{
  168 |   const id=await story(page,'Regenerasi aman');
  169 |   const assistantId=await page.evaluate(async sessionId=>{
  170 |     const db='/src/database/repositories/repository.ts',types='/src/types/domain.ts';
  171 |     const {repo,putOp}=await import(db) as typeof import('../../src/database/repositories/repository');
  172 |     const {schemas,stamp}=await import(types) as typeof import('../../src/types/domain');
  173 |     const user=schemas.messages.parse({...stamp(),sessionId,role:'user',content:'Halo penjaga.',status:'complete',createdAt:'2025-01-01T00:00:00.000Z'});
  174 |     const assistant=schemas.messages.parse({...stamp(),sessionId,role:'assistant',content:'JAWABAN_LAMA_TETAP_ADA',status:'complete',replyTo:user.id,createdAt:'2025-01-01T00:00:01.000Z'});
  175 |     const s=(await repo.get('sessions',sessionId))!;
  176 |     await repo.transaction([putOp('messages',user),putOp('messages',assistant),putOp('sessions',{...s,completedRounds:1})]);
  177 |     return assistant.id;
  178 |   },id);
  179 |   await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  180 |   await page.getByLabel('Buat ulang respons',{exact:true}).click();
  181 |   await expect(page.locator('.toast.error')).toBeVisible();
  182 |   await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  183 |   await page.evaluate(async({sessionId,originalId})=>{
  184 |     const db='/src/database/repositories/repository.ts',types='/src/types/domain.ts';
  185 |     const {repo}=await import(db) as typeof import('../../src/database/repositories/repository');
  186 |     const {schemas,stamp}=await import(types) as typeof import('../../src/types/domain');
  187 |     const original=(await repo.get('messages',originalId,sessionId))!;
  188 |     await repo.put('messages',schemas.messages.parse({...stamp(),sessionId,role:'assistant',content:'UNFINISHED_REPLACEMENT',status:'streaming',replyTo:original.replyTo,replacesId:originalId}));
  189 |   },{sessionId:id,originalId:assistantId});
  190 |   await page.reload();
  191 |   await expect(page.locator('.chat-message.assistant')).toHaveCount(1);
  192 |   await expect(page.locator('.chat-message.assistant')).toContainText('JAWABAN_LAMA_TETAP_ADA');
  193 | });
  194 | 
```