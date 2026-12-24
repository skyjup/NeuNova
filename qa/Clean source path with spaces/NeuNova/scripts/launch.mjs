import { spawn } from 'node:child_process';
import { open, unlink, mkdir, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { root, windows, exists, ensureDependencies, supportedNode } from './environment.mjs';
import { inspectServer } from './health.mjs';
const port = Number(process.env.NEUNOVA_PORT || 5173);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error('NEUNOVA_PORT harus angka 1024–65535.');
  process.exit(1);
}
const url = `http://localhost:${port}`;
const noOpen = process.argv.includes('--no-open');
let server;
let lock;
let shuttingDown = false;
const lockPath = path.join(root, '.runtime', `launcher-${port}.lock`);
async function chrome() {
  if (noOpen) return;
  const candidates = [
    process.env.CHROME_PATH,
    ...(windows
      ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
          .filter(Boolean)
          .map((p) => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'))
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/chromium',
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        ]),
  ].filter(Boolean);
  const executable = (
    await Promise.all(candidates.map(async (p) => ((await exists(p)) ? p : undefined)))
  ).find(Boolean);
  if (!executable) {
    console.warn(
      `\nChrome tidak ditemukan. Server tetap berjalan. Buka ${url} di Chrome atau set CHROME_PATH ke chrome.exe.\n`,
    );
    return;
  }
  const child = spawn(executable, ['--new-window', url], { detached: true, stdio: 'ignore' });
  child.once('error', (e) => console.warn(`Chrome gagal dibuka: ${e.message}. Buka ${url} secara manual.`));
  child.unref();
}
async function cleanup(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  await server?.close();
  if (lock) {
    await lock.close();
    await unlink(lockPath).catch(() => undefined);
  }
  console.log('\nNeuNova dihentikan. Cerita di browser tidak dihapus.');
  process.exit(code);
}
try {
  if (!supportedNode()) throw new Error(`Node ${process.versions.node} terlalu lama. Pasang Node 22.22.2+.`);
  const previous = await inspectServer(url);
  if (previous.state === 'ready') {
    console.log(`NeuNova sudah berjalan: ${url}. Menggunakan server yang sama, bukan membuka server kedua.`);
    await chrome();
    process.exit(0);
  }
  if (previous.state === 'other')
    throw new Error(
      `Port ${port} digunakan aplikasi atau salinan NeuNova lain. Jangan matikan proses acak. Hentikan pemilik port atau atur NEUNOVA_PORT secara eksplisit.`,
    );
  await mkdir(path.dirname(lockPath), { recursive: true });
  try {
    lock = await open(lockPath, 'wx');
    await lock.writeFile(JSON.stringify({ pid: process.pid, port }));
  } catch {
    throw new Error(
      `Launcher lain sedang menyiapkan port ${port}, atau ada lock dari proses terhenti. Tunggu hingga siap lalu jalankan ulang. Jika tidak ada terminal/proses NeuNova, hapus ${lockPath} dan coba lagi.`,
    );
  }
  await ensureDependencies();
  const { createServer, createLogger } = await import('vite');
  const logger = createLogger();
  for (const method of ['info', 'warn', 'error']) {
    const original = logger[method].bind(logger);
    logger[method] = (message, options) => {
      original(message, options);
      void appendFile(
        path.join(root, '.runtime', 'server.log'),
        `${new Date().toISOString()} ${method}: ${message}\n`,
      ).catch(() => undefined);
    };
  }
  server = await createServer({
    root,
    customLogger: logger,
    server: { host: '127.0.0.1', port, strictPort: true, allowedHosts: ['localhost', '127.0.0.1'] },
  });
  await server.listen();
  // Real HTTP readiness plus module transformation; never a fixed sleep before opening Chrome.
  if ((await inspectServer(url)).state !== 'ready')
    throw new Error('Server terbuka, tetapi pemeriksaan identitas NeuNova gagal.');
  const entry = await fetch(`${url}/src/main.tsx`, { signal: AbortSignal.timeout(60000) });
  if (!entry.ok) throw new Error('Kompilasi awal gagal. Periksa terminal dan .runtime/server.log.');
  console.log(
    `\nNeuNova siap di ${url}\nBuka Chrome setelah status ini. Tutup dengan Ctrl+C.\nLog: .runtime/server.log\nAlamat ini menyimpan data lokal per origin; jangan ganti port tanpa mengekspor data.\n`,
  );
  await chrome();
  process.on('SIGINT', () => void cleanup());
  process.on('SIGTERM', () => void cleanup());
} catch (error) {
  console.error(`\nGagal memulai NeuNova: ${error.message}\n`);
  await cleanup(1);
}
