import { Capacitor, registerPlugin } from '@capacitor/core';
import { forgetSecret, registerSecret } from './redact';
import type { Provider } from '../../types/domain';
interface NativeVault {
  set(options: { key: string; value: string }): Promise<void>;
  get(options: { key: string }): Promise<{ value?: string }>;
  remove(options: { key: string }): Promise<void>;
}
const Native = registerPlugin<NativeVault>('NeuNovaVault');
const memory = new Map<string, string>();
function notifyVault() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('neunova:vault-change'));
}
const storageKey = 'neunova-encrypted-vault-v1';
const encoder = new TextEncoder();
const bytes = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const b64 = (data: Uint8Array) => btoa(String.fromCharCode(...data));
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
let persistTail: Promise<void> = Promise.resolve();
let generation = 0;
let encryptionSalt: Uint8Array<ArrayBuffer> | undefined;
export const vault = {
  native: Capacitor.isNativePlatform(),
  hasEncrypted: () => typeof localStorage !== 'undefined' && !!localStorage.getItem(storageKey),
  unlocked: () => !!encryptionKey,
  async get(provider: Provider, sessionId?: string): Promise<string | undefined> {
    const get = async (scope: string) => {
      const key = `${scope}:${provider}`;
      const value = this.native ? (await Native.get({ key })).value : memory.get(key);
      if (value) registerSecret(value);
      return value;
    };
    return (sessionId ? await get(sessionId) : undefined) || (await get('global'));
  },
  async hasOwn(provider: Provider, scope = 'global') {
    return this.native
      ? !!(await Native.get({ key: `${scope}:${provider}` })).value
      : memory.has(`${scope}:${provider}`);
  },
  async set(provider: Provider, value: string, scope = 'global') {
    const key = `${scope}:${provider}`;
    if (!/^[\w.:-]{1,160}$/.test(scope) || value.length > 4096)
      throw new Error('Lingkup atau panjang kredensial tidak valid.');
    if (value.trim()) {
      registerSecret(value.trim());
      if (this.native) await Native.set({ key, value: value.trim() });
      else memory.set(key, value.trim());
    } else {
      if (this.native) await Native.remove({ key });
      else memory.delete(key);
    }
    if (encryptionKey) await this.persist();
    notifyVault();
  },
  async enableEncryption(password: string) {
    if (password.length < 12) throw new Error('Gunakan kata sandi minimal 12 karakter.');
    if (this.hasEncrypted() && !encryptionKey) throw new Error('Buka vault yang sudah ada terlebih dahulu.');
    const epoch = ++generation;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await derive(password, salt);
    if (epoch !== generation) throw new Error('Operasi vault telah dibatalkan.');
    encryptionSalt = salt;
    encryptionKey = key;
    await this.persist();
    notifyVault();
  },
  async persist() {
    const key = encryptionKey,
      salt = encryptionSalt,
      epoch = generation;
    if (!key || !salt) return;
    const data = encoder.encode(JSON.stringify(Object.fromEntries(memory)));
    const job = persistTail
      .catch(() => undefined)
      .then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
        if (epoch === generation)
          localStorage.setItem(
            storageKey,
            JSON.stringify({ version: 1, salt: b64(salt), iv: b64(iv), data: b64(encrypted) }),
          );
      });
    persistTail = job;
    await job;
  },
  async unlock(password: string) {
    const epoch = generation;
    const payload = localStorage.getItem(storageKey);
    if (!payload) throw new Error('Vault terenkripsi belum dibuat.');
    try {
      const record = JSON.parse(payload) as { salt: string; iv: string; data: string };
      const salt = bytes(record.salt);
      const key = await derive(password, salt);
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: bytes(record.iv) },
        key,
        bytes(record.data),
      );
      if (epoch !== generation) throw new Error('cancelled');
      const values: unknown = JSON.parse(new TextDecoder().decode(plain));
      if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('invalid');
      for (const [name, value] of Object.entries(values))
        if (typeof value === 'string' && /^[\w-]+:(gemini|openrouter|groq)$/.test(name)) {
          memory.set(name, value);
          registerSecret(value);
        }
      encryptionKey = key;
      encryptionSalt = salt;
      notifyVault();
    } catch {
      throw new Error('Vault tidak dapat dibuka. Kata sandi salah atau data rusak.');
    }
  },
  lock() {
    generation++;
    for (const value of memory.values()) forgetSecret(value);
    memory.clear();
    encryptionKey = undefined;
    encryptionSalt = undefined;
    notifyVault();
  },
  clearEncrypted() {
    localStorage.removeItem(storageKey);
    this.lock();
  },
};
