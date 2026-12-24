import { Capacitor, registerPlugin } from '@capacitor/core';
import { forgetSecret, registerSecret } from './redact';
import { StageSchema, type Provider } from '../../types/domain';
export interface VaultEntry {
  provider: Provider;
  value: string;
  scope?: string;
}
interface NativeVault {
  get(options: { key: string }): Promise<{ value?: string }>;
  listKeys(): Promise<{ keys: string[] }>;
  setMany(options: { entries: { key: string; value: string }[] }): Promise<void>;
}
const Native = registerPlugin<NativeVault>('NeuNovaVault');
const memory = new Map<string, string>();
const storageKey = 'neunova-encrypted-vault-v1';
const encoder = new TextEncoder();
const bytes = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const b64 = (data: Uint8Array) => {
  let text = '';
  for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
  return btoa(text);
};
const validName = (name: string) => /^[\w.:-]{1,160}:(gemini|openrouter|groq)$/.test(name);
const stageScope = (stage: number) => `stage.${StageSchema.parse(stage)}`;
function notifyVault() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('neunova:vault-change'));
}
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
let encryptionKey: CryptoKey | undefined;
let encryptionSalt: Uint8Array<ArrayBuffer> | undefined;
let loadedPayload: string | undefined;
let generation = 0;
let writeTail: Promise<unknown> = Promise.resolve();
function serialized<T>(action: () => Promise<T>): Promise<T> {
  const job = writeTail.then(action, action);
  writeTail = job.catch(() => undefined);
  return job;
}
async function withBrowserLock<T>(action: () => Promise<T>, writing = false): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks)
    return navigator.locks.request('neunova:credential-vault', action);
  // Do not claim cross-tab atomic persistence on browsers that cannot provide it.
  if (writing && typeof window !== 'undefined')
    throw new Error(
      'Penyimpanan vault memerlukan Web Locks. Gunakan Chrome terbaru melalui localhost/HTTPS.',
    );
  return action();
}
function replaceMemory(values: Map<string, string>) {
  // Keep prior keys redacted while an in-flight request can still report them.
  memory.clear();
  for (const [name, value] of values) {
    memory.set(name, value);
    registerSecret(value);
  }
}
function checkEpoch(epoch: number) {
  if (epoch !== generation) throw new Error('Operasi vault telah dibatalkan.');
}
function parseCipher(payload: string) {
  if (payload.length > 20_000_000) throw new Error('invalid');
  const record = JSON.parse(payload) as { version: number; salt: string; iv: string; data: string };
  if (
    record.version !== 1 ||
    typeof record.salt !== 'string' ||
    typeof record.iv !== 'string' ||
    typeof record.data !== 'string'
  )
    throw new Error('invalid');
  return record;
}
async function decipher(payload: string, key: CryptoKey): Promise<Map<string, string>> {
  const record = parseCipher(payload);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(record.iv) },
    key,
    bytes(record.data),
  );
  const values: unknown = JSON.parse(new TextDecoder().decode(plain));
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('invalid');
  const entries = Object.entries(values);
  if (entries.some(([name, value]) => !validName(name) || typeof value !== 'string' || value.length > 4096))
    throw new Error('invalid');
  return new Map(entries.filter(([, v]) => !!v) as [string, string][]);
}
async function cipherPayload(values: Map<string, string>, key: CryptoKey, salt: Uint8Array<ArrayBuffer>) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoder.encode(JSON.stringify(Object.fromEntries(values))),
    ),
  );
  return JSON.stringify({ version: 1, salt: b64(salt), iv: b64(iv), data: b64(encrypted) });
}
/** Called only while holding the cross-tab lock. Never merge from a stale RAM snapshot. */
async function latestSnapshot(epoch: number) {
  checkEpoch(epoch);
  if (!encryptionKey || !encryptionSalt) return { values: new Map(memory), payload: undefined };
  const payload = localStorage.getItem(storageKey);
  try {
    if (!payload || parseCipher(payload).salt !== b64(encryptionSalt)) throw new Error('changed');
    const values = payload === loadedPayload ? new Map(memory) : await decipher(payload, encryptionKey);
    checkEpoch(epoch);
    return { values, payload };
  } catch {
    if (epoch === generation) vault.lock();
    throw new Error(
      'Vault berubah, dihapus, atau dikunci di tab lain. Buka kembali vault sebelum menyimpan.',
    );
  }
}
async function refreshBrowser() {
  if (vault.native || !encryptionKey) return;
  const epoch = generation;
  return serialized(() =>
    withBrowserLock(async () => {
      checkEpoch(epoch);
      const latest = await latestSnapshot(epoch);
      checkEpoch(epoch);
      if (latest.payload !== loadedPayload) {
        replaceMemory(latest.values);
        loadedPayload = latest.payload;
        notifyVault();
      }
    }),
  );
}
async function readSecret(name: string): Promise<string | undefined> {
  if (!validName(name)) throw new Error('Lingkup kredensial tidak valid.');
  await refreshBrowser();
  const value = vault.native ? (await Native.get({ key: name })).value : memory.get(name);
  if (value) registerSecret(value);
  return value;
}
export const vault = {
  native: Capacitor.isNativePlatform(),
  hasEncrypted: () => typeof localStorage !== 'undefined' && !!localStorage.getItem(storageKey),
  unlocked: () => !!encryptionKey,
  refresh: refreshBrowser,
  /** Legacy global/session override API. Stage credentials never fall back to another stage. */
  async get(provider: Provider, sessionId?: string): Promise<string | undefined> {
    return (
      (sessionId ? await readSecret(`${sessionId}:${provider}`) : undefined) ||
      (await readSecret(`global:${provider}`))
    );
  },
  async getOwn(provider: Provider, scope = 'global') {
    return readSecret(`${scope}:${provider}`);
  },
  async hasOwn(provider: Provider, scope = 'global') {
    return !!(await this.getOwn(provider, scope));
  },
  async getStage(provider: Provider, stage: number, sessionId?: string): Promise<string | undefined> {
    return (
      (sessionId ? await this.getOwn(provider, sessionId) : undefined) ||
      (await this.getOwn(provider, stageScope(stage))) ||
      (stage === 1 ? await this.getOwn(provider) : undefined)
    );
  },
  async stageNumbers(provider: Provider): Promise<number[]> {
    await refreshBrowser();
    const names = this.native ? (await Native.listKeys()).keys : [...memory.keys()];
    const stages = new Set<number>();
    for (const name of names) {
      const match = /^stage\.(\d+):(gemini|openrouter|groq)$/.exec(name);
      if (match && match[2] === provider && StageSchema.safeParse(Number(match[1])).success)
        stages.add(Number(match[1]));
      if (name === `global:${provider}`) stages.add(1);
    }
    return [...stages].sort((a, b) => a - b);
  },
  async setStage(provider: Provider, stage: number, value: string) {
    return this.set(provider, value, stageScope(stage));
  },
  async removeStage(provider: Provider, stage: number) {
    return this.setMany([
      { provider, scope: stageScope(stage), value: '' },
      ...(stage === 1 ? [{ provider, scope: 'global', value: '' }] : []),
    ]);
  },
  async set(provider: Provider, value: string, scope = 'global') {
    return this.setMany([{ provider, value, scope }]);
  },
  /** Serialized validated batch; encrypted writes merge with the latest snapshot under a cross-tab lock. */
  async setMany(entries: VaultEntry[]) {
    if (entries.length > 3000) throw new Error('Terlalu banyak kredensial dalam satu operasi.');
    const seen = new Set<string>();
    const clean = entries.map((entry) => {
      const name = `${entry.scope ?? 'global'}:${entry.provider}`;
      if (!validName(name) || typeof entry.value !== 'string' || entry.value.length > 4096 || seen.has(name))
        throw new Error('Lingkup, panjang, atau duplikasi kredensial tidak valid.');
      seen.add(name);
      return { key: name, value: entry.value.trim() };
    });
    const epoch = generation;
    return serialized(async () => {
      checkEpoch(epoch);
      if (this.native) {
        await Native.setMany({ entries: clean });
        clean.forEach((e) => {
          if (e.value) registerSecret(e.value);
        });
      } else {
        await withBrowserLock(async () => {
          checkEpoch(epoch);
          if (this.hasEncrypted() && !encryptionKey && clean.some((e) => !!e.value))
            throw new Error('Buka vault terenkripsi sebelum menyimpan kunci.');
          const latest = await latestSnapshot(epoch);
          const next = latest.values;
          clean.forEach((e) => {
            if (e.value) next.set(e.key, e.value);
            else next.delete(e.key);
          });
          const payload =
            encryptionKey && encryptionSalt
              ? await cipherPayload(next, encryptionKey, encryptionSalt)
              : undefined;
          checkEpoch(epoch);
          // Atomic publication: a quota error does not publish any of the batch in memory.
          if (payload) {
            if (localStorage.getItem(storageKey) !== latest.payload)
              throw new Error('Vault berubah saat disimpan. Coba lagi.');
            localStorage.setItem(storageKey, payload);
            loadedPayload = payload;
          }
          replaceMemory(next);
        }, !!encryptionKey);
      }
      notifyVault();
    });
  },
  async enableEncryption(password: string) {
    if (password.length < 12) throw new Error('Gunakan kata sandi minimal 12 karakter.');
    if (this.hasEncrypted() && !encryptionKey) throw new Error('Buka vault yang sudah ada terlebih dahulu.');
    const epoch = ++generation;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await derive(password, salt);
    await serialized(() =>
      withBrowserLock(async () => {
        checkEpoch(epoch);
        if (this.hasEncrypted() && !encryptionKey)
          throw new Error('Buka vault yang sudah ada terlebih dahulu.');
        const latest = await latestSnapshot(epoch);
        const payload = await cipherPayload(latest.values, key, salt);
        checkEpoch(epoch);
        localStorage.setItem(storageKey, payload);
        replaceMemory(latest.values);
        encryptionSalt = salt;
        encryptionKey = key;
        loadedPayload = payload;
        notifyVault();
      }, true),
    );
  },
  async unlock(password: string) {
    const epoch = generation;
    try {
      await serialized(() =>
        withBrowserLock(async () => {
          checkEpoch(epoch);
          const payload = localStorage.getItem(storageKey);
          if (!payload) throw new Error('invalid');
          const salt = bytes(parseCipher(payload).salt);
          const key = await derive(password, salt);
          const values = await decipher(payload, key);
          checkEpoch(epoch);
          if (localStorage.getItem(storageKey) !== payload) throw new Error('changed');
          replaceMemory(values);
          encryptionKey = key;
          encryptionSalt = salt;
          loadedPayload = payload;
          notifyVault();
        }),
      );
    } catch {
      throw new Error('Vault tidak dapat dibuka. Kata sandi salah, operasi dibatalkan, atau data rusak.');
    }
  },
  lock() {
    generation++;
    for (const value of memory.values()) forgetSecret(value);
    replaceMemory(new Map());
    encryptionKey = undefined;
    encryptionSalt = undefined;
    loadedPayload = undefined;
    notifyVault();
  },
  async clearEncrypted() {
    this.lock();
    const epoch = generation;
    await serialized(() =>
      withBrowserLock(async () => {
        checkEpoch(epoch);
        localStorage.removeItem(storageKey);
        notifyVault();
      }, true),
    );
  },
};
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    if (encryptionKey)
      void refreshBrowser().catch(() => {
        /* stale/rotated vault is locked by refresh */
      });
    else if (memory.size) vault.lock();
    else notifyVault();
  });
}
