import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
export const root = fileURLToPath(new URL('../', import.meta.url));
export const windows = process.platform === 'win32';
export function supportedNode(version = process.versions.node) {
  const [major, minor, patch] = version.split('.').map(Number);
  return major > 22 || (major === 22 && (minor > 22 || (minor === 22 && patch >= 2)));
}
export async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
export function run(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    // Windows .cmd files require cmd.exe. All callers use fixed package commands, never imported/user narrative data.
    const executable = windows && /\.(cmd|bat)$/i.test(command) ? process.env.ComSpec || 'cmd.exe' : command;
    const params = executable !== command ? ['/d', '/s', '/c', command, ...args] : args;
    const child = spawn(executable, params, { cwd: root, stdio: 'inherit', ...options });
    child.once('error', (e) => reject(new Error(`Tidak dapat menjalankan ${command}: ${e.message}`)));
    child.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${command} gagal (kode ${code ?? 'terhenti'}). Lihat pesan di atas.`)),
    );
  });
}
export const npm = (args) => run(windows ? 'npm.cmd' : 'npm', args);
export async function ensureDependencies(force = false) {
  if (!supportedNode())
    throw new Error(
      `Node ${process.versions.node} tidak didukung. Pasang Node.js 22.22.2 atau LTS lebih baru dari https://nodejs.org kemudian buka terminal baru.`,
    );
  await npm(['--version']);
  const hash = createHash('sha256')
    .update(await readFile(path.join(root, 'package-lock.json')))
    .update(process.platform)
    .update(process.versions.node.split('.')[0])
    .digest('hex');
  const marker = path.join(root, '.runtime', 'dependencies.sha256');
  const ready =
    (await exists(path.join(root, 'node_modules', 'vite', 'package.json'))) &&
    (await exists(path.join(root, 'node_modules', '@capacitor', 'cli', 'package.json')));
  const previous = await readFile(marker, 'utf8').catch(() => '');
  if (force || !ready || previous !== hash) {
    console.log(
      '\nMenyiapkan dependensi sesuai package-lock.json (npm ci). Internet diperlukan saat pemasangan awal.\n',
    );
    await npm(['ci', '--no-fund']);
    await mkdir(path.dirname(marker), { recursive: true });
    await writeFile(marker, hash);
  }
}
