import { rm, lstat } from 'node:fs/promises';
import { root } from './environment.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const generated = [
  'dist',
  'test-results',
  'playwright-report',
  'coverage',
  'android/build',
  'android/app/build',
  'android/.gradle',
];
export async function clean() {
  for (const name of generated) {
    const full = path.resolve(root, name);
    if (!full.startsWith(path.resolve(root) + path.sep)) throw new Error('Jalur pembersihan tidak aman.');
    const stat = await lstat(full).catch(() => undefined);
    if (stat?.isSymbolicLink()) throw new Error(`Pembersihan symlink ditolak: ${name}`);
    await rm(full, { recursive: true, force: true });
    console.log(`Bersih: ${name}`);
  }
  console.log(
    'Hanya artefak build/tes yang dihapus. Source, dependensi, ekspor, kunci, data browser dan data aplikasi Android tidak disentuh.',
  );
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)))
  clean().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
