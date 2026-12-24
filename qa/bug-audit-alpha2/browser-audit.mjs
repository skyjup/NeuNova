import { chromium, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const base = 'http://localhost:5173';
const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const results = {scope:'Isolated temporary browser contexts, synthetic data only; no application source changes',checks:[],pageErrors:[],providerRequests:0};
async function context() {
  const ctx = await browser.newContext({viewport:{width:1440,height:1000}});
  await ctx.route(/https:\/\/(generativelanguage\.googleapis\.com|openrouter\.ai|api\.groq\.com)\//, async route => {results.providerRequests++; await route.abort();});
  ctx.on('page', p => p.on('pageerror', e => results.pageErrors.push(e.message)));
  return ctx;
}
async function data(page, table, sessionId) {
  return page.evaluate(async ({table,sessionId}) => {
    const {repo} = await import('/src/database/repositories/repository.ts');
    return sessionId ? repo.forSession(table,sessionId) : repo.all(table);
  },{table,sessionId});
}
async function newStory(page,title) {
  await page.goto(base);
  await page.locator('.heading-actions').getByRole('button',{name:'Cerita baru'}).click();
  await page.getByRole('dialog').getByLabel('Nama ceritamu').fill(title);
  await page.getByRole('dialog').getByRole('button',{name:'Ciptakan cerita'}).click();
  await expect(page.getByLabel('Pesan roleplay')).toBeVisible();
  return page.url().split('/chat/')[1];
}
async function openLore(page) {
  await page.getByRole('button',{name:'Lore dunia',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
async function createLore(page,title,content,sessionId) {
  await openLore(page);
  await page.getByRole('dialog').getByRole('button',{name:'Bagian baru'}).click();
  const d = page.getByRole('dialog',{name:'Bagian lore baru'});
  await d.getByLabel('Judul').fill(title);
  await d.getByRole('button',{name:'Simpan',exact:true}).click();
  await expect(page.getByLabel('Judul bagian lore')).toHaveValue(title);
  await page.getByLabel('Isi lore',{exact:true}).fill(content);
  await expect.poll(async ()=>(await data(page,'lore_entries',sessionId))[0]?.content).toBe(content);
}
try {
  const ctx = await context();
  const tabA = await ctx.newPage();
  const id = await newStory(tabA,'Audit lintas tab');
  await createLore(tabA,'Pelabuhan audit','ORIGINAL_LORE',id);
  const tabB = await ctx.newPage();
  await tabB.goto(base+'/#/chat/'+id);
  await openLore(tabB);
  await expect(tabB.getByLabel('Isi lore',{exact:true})).toHaveValue('ORIGINAL_LORE');
  await tabA.getByLabel('Isi lore',{exact:true}).fill('NEW_LORE_FROM_TAB_A');
  await expect.poll(async ()=>(await data(tabA,'lore_entries',id))[0]?.content).toBe('NEW_LORE_FROM_TAB_A');
  // Read the DB on B, then force a non-destructive UI query refresh. This is not a timing assertion.
  const bDB = (await data(tabB,'lore_entries',id))[0].content;
  await tabB.getByLabel('Cari bagian lore').fill('Pelabuhan');
  await expect(tabB.getByRole('button',{name:'Pelabuhan audit World Setting',exact:true})).toBeVisible();
  const bEditor = await tabB.getByLabel('Isi lore',{exact:true}).inputValue();
  results.checks.push({id:'BUG-05a',description:'A saved lore revision is not reflected in an already-open B editor',dbContent:bDB,editorContent:bEditor,reproduced:bDB!==bEditor});
  // An unrelated title edit on stale B should not roll content back to the old revision.
  await tabB.getByLabel('Judul bagian lore').fill('Judul diganti di B');
  await expect.poll(async ()=>(await data(tabB,'lore_entries',id))[0]?.title).toBe('Judul diganti di B');
  const afterTitle = (await data(tabB,'lore_entries',id))[0].content;
  results.checks.push({id:'BUG-05b',description:'Renaming lore in a stale tab overwrites the newer content without a conflict warning',afterTitleEdit:afterTitle,reproduced:afterTitle==='ORIGINAL_LORE'});
  // A saves a new revision; B deletes from its stale editor.
  await tabA.getByLabel('Isi lore',{exact:true}).fill('LATEST_BEFORE_DELETE');
  await expect.poll(async ()=>(await data(tabA,'lore_entries',id))[0]?.content).toBe('LATEST_BEFORE_DELETE');
  await tabB.getByLabel('Hapus bagian lore',{exact:true}).click();
  await tabB.getByRole('dialog',{name:'Hapus bagian lore?'}).getByRole('button',{name:'Ya, lanjutkan'}).click();
  await expect.poll(async ()=>(await data(tabB,'lore_entries',id)).length).toBe(0);
  const versions = await data(tabB,'lore_versions',id);
  const deletion = versions.find(v=>v.reason==='Sebelum penghapusan');
  results.checks.push({id:'BUG-05c',description:'Deletion history stores stale editor contents, losing the latest saved revision',deletionSnapshot:deletion?.content,latestRetainedInHistory:versions.some(v=>v.content==='LATEST_BEFORE_DELETE'),reproduced:deletion?.content!=='LATEST_BEFORE_DELETE'&&!versions.some(v=>v.content==='LATEST_BEFORE_DELETE')});
  await tabB.getByLabel('Bagian lore terhapus').click();
  await tabB.screenshot({path:'/home/user/qa/bug-audit-alpha2/lore-stale-deletion.png',fullPage:true});
  await ctx.close();

  const vaultCtx = await context();
  const vA = await vaultCtx.newPage();
  await vA.goto(base);
  await expect(vA.getByRole('heading',{name:/Selamat datang/})).toBeVisible();
  await vA.evaluate(async()=>{
    const {vault}=await import('/src/core/security/vault.ts');
    await vault.enableEncryption('audit-password-not-real');
    await vault.setStage('gemini',1,'audit-fixture-stage-1-not-a-real-key');
  });
  const vB = await vaultCtx.newPage();
  await vB.goto(base);
  await expect(vB.getByRole('heading',{name:/Selamat datang/})).toBeVisible();
  await vB.evaluate(async()=>{const {vault}=await import('/src/core/security/vault.ts'); await vault.unlock('audit-password-not-real');});
  // Both tabs are unlocked. Sequential bulk imports use the real importer and Web Locks.
  for (const [page,stage] of [[vA,14],[vB,15]]) {
    await page.evaluate(async stage=>{
      const {applyStageKeys}=await import('/src/ai/configuration/stage-import.ts');
      await applyStageKeys(JSON.stringify({neuron_stages:[{stage,gemini:`audit-fixture-stage-${stage}-not-a-real-key`,openrouter:'',groq:''}]}));
    },stage);
  }
  const inspectVault = page => page.evaluate(async()=>{
    const {vault}=await import('/src/core/security/vault.ts');
    return vault.stageNumbers('gemini');
  });
  const aMemory=await inspectVault(vA), bMemory=await inspectVault(vB);
  const fresh = await vaultCtx.newPage();
  await fresh.goto(base);
  await expect(fresh.getByRole('heading',{name:/Selamat datang/})).toBeVisible();
  const persisted = await fresh.evaluate(async()=>{
    const {vault}=await import('/src/core/security/vault.ts');
    await vault.unlock('audit-password-not-real');
    return vault.stageNumbers('gemini');
  });
  results.checks.push({id:'BUG-06',description:'An unlocked tab writes a stale encrypted-vault snapshot and drops keys saved in another tab, even with sequential bulk imports',aMemory,bMemory,persisted,expectedStages:[1,14,15],reproduced:!persisted.includes(14)&&persisted.includes(15)});
  await vaultCtx.close();
} finally {
  await writeFile('/home/user/qa/bug-audit-alpha2/browser-results.json',JSON.stringify(results,null,2));
  console.log(JSON.stringify(results,null,2));
  await browser.close();
}
