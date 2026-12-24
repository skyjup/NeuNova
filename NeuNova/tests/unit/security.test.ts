import { test, expect, beforeEach } from 'vitest';
import { vault } from '../../src/core/security/vault';
import { redact } from '../../src/core/security/redact';
import { validatePackage, safeImage } from '../../src/import-export/packages';
import { defaultSettings } from '../../src/types/defaults';
import { schemas, stamp, now } from '../../src/types/domain';
import { journalDraft, readDraftJournal, clearDraftJournal } from '../../src/sessions/draft-journal';
const stored = new Map<string, string>();
beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => {
        stored.set(key, value);
      },
      removeItem: (key: string) => {
        stored.delete(key);
      },
    },
  });
  vault.lock();
  stored.clear();
});
test('browser encrypted vault roundtrips and wrong password does not expose plaintext', async () => {
  await vault.set('gemini', 'test-only-secret');
  await vault.enableEncryption('test-password-longer-than-twelve');
  expect(stored.get('neunova-encrypted-vault-v1')).not.toContain('test-only-secret');
  vault.lock();
  expect(await vault.get('gemini')).toBeUndefined();
  await expect(vault.unlock('incorrect-password')).rejects.toThrow('tidak dapat');
  expect(await vault.get('gemini')).toBeUndefined();
  await vault.unlock('test-password-longer-than-twelve');
  expect(await vault.get('gemini')).toBe('test-only-secret');
  await vault.clearEncrypted();
  expect(vault.hasEncrypted()).toBe(false);
  expect(await vault.get('gemini')).toBeUndefined();
});
test('concurrent encrypted edits persist latest snapshot, session key overrides global', async () => {
  await vault.enableEncryption('test-password-longer-than-twelve');
  await Promise.all([vault.set('gemini', 'global-test-key'), vault.set('groq', 'groq-test-key')]);
  await vault.set('gemini', 'session-test-key', 'session-x');
  expect(await vault.get('gemini', 'session-x')).toBe('session-test-key');
  vault.lock();
  await vault.unlock('test-password-longer-than-twelve');
  expect(await vault.get('groq')).toBe('groq-test-key');
  expect(await vault.get('gemini')).toBe('global-test-key');
  await vault.set('gemini', '', 'session-x');
  expect(await vault.get('gemini', 'session-x')).toBe('global-test-key');
});
test('authorization bearer redaction removes token as well as header', () => {
  expect(redact('authorization: Bearer plain-unregistered-token')).not.toContain('plain-unregistered-token');
});
test('untrusted asset may not smuggle settings or scripts; colors and paths validated', () => {
  const envelope = {
    format: 'neunova',
    schemaVersion: 1,
    appVersion: 'test',
    exportedAt: now(),
    kind: 'story',
    name: 'Asset',
    records: { app_settings: [defaultSettings()] },
  };
  expect(() => validatePackage(JSON.stringify(envelope))).toThrow('tidak diizinkan');
  for (const input of [
    'javascript:alert(1)',
    '/assets/../../secret.jpg',
    'data:image/svg+xml,<svg/>',
    'https://evil.example/track.jpg',
  ])
    expect(safeImage(input)).toBe('/assets/aetherfall.jpg');
  expect(() =>
    schemas.characters.parse({ ...stamp(), name: 'Test', color: 'url(https://evil.example/)' }),
  ).toThrow();
});
test('draft crash journal validates scope and timestamps and deletes only selected session', () => {
  journalDraft('a', 'draft A');
  journalDraft('b', 'draft B');
  expect(readDraftJournal('a', '2020-01-01T00:00:00.000Z')).toBe('draft A');
  expect(readDraftJournal('a', '9999-01-01T00:00:00.000Z')).toBeUndefined();
  clearDraftJournal('a');
  expect(readDraftJournal('a', '2020')).toBeUndefined();
  expect(readDraftJournal('b', '2020')).toBe('draft B');
});

test('locking during an asynchronous unlock invalidates the pending unlock', async () => {
  await vault.set('gemini', 'test-only-secret');
  await vault.enableEncryption('test-password-longer-than-twelve');
  vault.lock();
  const pending = vault.unlock('test-password-longer-than-twelve');
  vault.lock();
  await expect(pending).rejects.toThrow();
  expect(vault.unlocked()).toBe(false);
  expect(await vault.get('gemini')).toBeUndefined();
});

test('locked encrypted vault rejects writes and does not replace durable keys with temporary values', async () => {
  await vault.setStage('gemini', 1, 'test-only-saved-fixture');
  await vault.enableEncryption('test-password-longer-than-twelve');
  vault.lock();
  const before = stored.get('neunova-encrypted-vault-v1');
  await expect(vault.setStage('gemini', 2, 'test-only-new-fixture')).rejects.toThrow('Buka vault');
  expect(stored.get('neunova-encrypted-vault-v1')).toBe(before);
  await vault.unlock('test-password-longer-than-twelve');
  expect(await vault.stageNumbers('gemini')).toEqual([1]);
});
test('encryption creation and password change racing with a local lock do not publish partial state', async () => {
  await vault.set('gemini', 'test-only-old-fixture');
  const creating = vault.enableEncryption('test-password-longer-than-twelve');
  vault.lock();
  await expect(creating).rejects.toThrow('dibatalkan');
  expect(vault.hasEncrypted()).toBe(false);
  await vault.set('gemini', 'test-only-old-fixture');
  await vault.enableEncryption('test-password-longer-than-twelve');
  const before = stored.get('neunova-encrypted-vault-v1');
  const rotating = vault.enableEncryption('test-password-rotated-long');
  vault.lock();
  await expect(rotating).rejects.toThrow('dibatalkan');
  expect(stored.get('neunova-encrypted-vault-v1')).toBe(before);
  await vault.unlock('test-password-longer-than-twelve');
  expect(await vault.get('gemini')).toBe('test-only-old-fixture');
});
