# Bukti pengujian — 0.1.0-alpha.1

**Tanggal: 23 Desember 2026 (UTC).** Hasil berikut berasal dari eksekusi lokal, bukan klaim GitHub CI, Windows asli, provider live, atau perangkat Android. Fixture hanya dipakai di direktori tes, tidak sebagai respons aplikasi produksi.

## Lingkungan

Linux; Node.js 22.23.5, npm 10.9.9, Java Temurin 21.0.13.1; React 19, TypeScript 5.9.3, Vite 7.3.8, Capacitor 8.7.2, Vitest 5.1.2, Playwright 1.66.1/Chromium headless. Android SDK/build tools 36, Gradle 8.14.3. Browser diuji pada desktop dan viewport mobile; viewport mobile **bukan** perangkat Android native.

## Hasil terakhir

| Pemeriksaan                                                    | Hasil                                 | Makna dan batas                                                                                                          |
| -------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `npm ci` melalui launcher                                      | PASS · 229 paket dipasang             | Lockfile dapat dipasang di lingkungan Linux ini                                                                          |
| `npm run format:check`                                         | PASS                                  | Source/tes/script/config yang dicakup Prettier                                                                           |
| `npm run typecheck`                                            | PASS                                  | TypeScript strict, termasuk kode tes                                                                                     |
| `npm test`                                                     | **78/78 PASS**, 6 file, 5,11 s        | Unit/integrasi/UI; bukan panggilan provider asli                                                                         |
| `npm run test:scripts`                                         | **3/3 PASS**                          | Minimum Node, cleanup whitelist, health identity/error                                                                   |
| `npm run test:e2e`                                             | **9/9 PASS**, 48,6 s                  | Chromium headless, satu worker, tanpa retry                                                                              |
| `npm run build`                                                | PASS · 1.810 modul                    | Build web produksi; dua warning komentar PURE dari Zod nonfatal                                                          |
| `npm audit --audit-level=low`                                  | **0 advisories ditemukan**            | Hasil point-in-time; bukan jaminan bebas kerentanan selamanya                                                            |
| `npx cap sync android`                                         | PASS                                  | Aset web terbaru dan `loggingBehavior: none` disalin                                                                     |
| Gradle assemble debug + host-test target + instrumentation APK | PASS · 41 s, 142 task (79 dieksekusi) | Debug APK dibangun; instrumentation APK dikompilasi, tidak dijalankan                                                    |
| Java host `SchemaGuardTest`                                    | **2/2 PASS**                          | Whitelist/SQL identifier; bukan eksekusi SQLite Android                                                                  |
| `apksigner verify --verbose`                                   | PASS · signature v2                   | Tanda tangan debug tooling, bukan release key pemilik                                                                    |
| Perbandingan aset APK ↔ `dist`                                 | PASS · 39 file identik byte-for-byte  | APK memuat web build terbaru; tidak menunjuk dev-server URL                                                              |
| Production preview browser                                     | PASS                                  | Home/create/template/draft-reload/Cortex, 390 px tanpa overflow, nol page error/permintaan eksternal pada alur tanpa key |

Durasi bergantung beban mesin; bukan benchmark performa perangkat. Audit awal yang menemukan advisory disimpan sebagai riwayat di `dependency-audit-initial.json`; hasil awal tersebut bukan kondisi dependency final.

Host Java juga dieksekusi ulang dengan `:app:testDebugUnitTest --rerun-tasks`: **PASS, 22 s, 78 task dieksekusi**, dua test case tanpa failure/error/skip.

## Rincian 78 tes

- **Foundation — 10:** schema/storage, isolasi, lifecycle sesi, memory/lore invariants dasar.
- **Provider/naratif — 16:** parser Gemini/OpenRouter/Groq, usage/cost, partial-usage label, SSE split UTF-8/CRLF/multiline dan abort pending read, JSON 429, error, redaction, scheduling/dice/review.
- **Domain services — 29:** full/session packages, references/collisions, lima clone mode, checkpoint, nested IDs, scoped AI config, source evidence, memory caps/protection/versions/expiry, lore ranking, world effects/relations/inventory, context agency/overflow, story presets dan character cleanup.
- **Orchestration — 15:** fixture request aktual per task, fallback dan model yang dipakai, 401/429, no retry setelah stream parsial, consent/key gates, concurrency/global ceiling, stop/double-send/draft, concurrent maintenance dedup, T2 sebelum T3, malformed/stale rejection, NPC evidence signals.
- **Security — 6:** enkripsi/round-trip/wrong password, concurrent encrypted edits, session key override, lock membatalkan unlock yang tertunda, Authorization redaction, untrusted assets, crash journal.
- **UI — 2:** Escape hanya menutup dialog teratas dan fokus kembali; form identitas sesi tidak mengubah profil global.

## Sembilan alur browser

1. Navigasi semua layar desktop/mobile, tidak ada horizontal overflow pada alur yang diperiksa, nol page error.
2. Draf dan identitas sesi bertahan setelah reload; lore autosave/reload; Escape nested dialog.
3. Clone, rename, archive, restore, konfirmasi hapus, dan pembatalan hapus.
4. Tanpa key: nol request provider, tidak ada jawaban rekaan, draf tetap tersedia.
5. Tema tersimpan dan full-backup JSON dapat diimpor sebagai salinan.
6. **Fixture SSE saja:** konfigurasi key/consent melalui UI → pipeline streaming → usage 123 input/19 output/142 total. Angka ini data uji, bukan penggunaan API pengguna.
7. **1.000 pesan lokal buatan tes:** pesan terakhir/pertama terlihat melalui wheel scrolling; kurang dari 60 baris DOM. Storage masih memuat record sesi ke memori, jadi ini bukan jaminan 100.000 pesan.
8. Tab kedua menerima invalidation saat sesi dibuat, diubah judulnya, dan dihapus. Ini bukan collaborative editor/conflict-resolution test lengkap.
9. Semua enam tema dapat dipilih; ukuran teks 14→20 px mengubah teks layar nyata dan bertahan setelah reload.

## Launcher Linux: pemeriksaan terpisah

- Cold start pada port 5187, tanpa marker dependensi: `npm ci`, health identity, dan transform `src/main.tsx` berhasil sebelum pesan siap.
- Startup ulang dengan marker tidak menjalankan instalasi ulang; launcher kedua memakai server yang sama.
- Chrome tidak ditemukan: menampilkan instruksi/URL, server tetap tersedia.
- Foreign HTTP server pada port 5188: launcher keluar kode 1 dengan error jelas; proses asing tetap berjalan dan tidak diubah.
- SIGINT langsung ke proses launcher: keluar kode 0, port tertutup, lock dihapus.
- Menghentikan seluruh process group secara paksa dapat meninggalkan lock; QA menghapus hanya lock uji setelah memastikan proses/port mati. Perilaku stale lock didokumentasikan di WINDOWS.

**Tidak satu pun pemeriksaan di atas membuktikan `run.bat` telah lulus di Windows CMD.** Path spasi, Chrome GUI, izin laptop, Ctrl+C CMD, missing Node/npm, dan semua batch script perlu trial Windows asli.

## Uji paket distribusi bersih

ZIP source diekstrak ke folder Linux yang namanya mengandung spasi, tanpa dependensi atau marker runtime. Launcher berhasil memasang 229 paket, menjalankan server port 5190, dan memverifikasi readiness. Browser berhasil membuka home/ketiga cover lokal, membuat sesi, dan memulihkan draf segera setelah reload tanpa page error. `npm run build` dan `npm run format:check` pada source hasil ekstraksi juga lulus; output web mempunyai nama hash yang sama. Health check proyek utama mengenali salinan tersebut sebagai proyek berbeda. Ini menguji kelengkapan source ZIP dan path spasi Linux, **bukan Windows CMD**.

## Bukti visual

`docs/screenshots/` berisi home desktop/mobile, chat desktop/mobile, dan Cortex desktop. Semuanya diambil dari **build produksi terbaru**, dengan Inter variable lokal. Pembuka Aetherfall diberi label template lokal; screenshot bukan live AI. Tidak ada key pribadi dalam capture.

## Belum lulus / belum dijalankan

- **Android runtime:** tes instrumentation berjumlah dua telah dikompilasi, belum dijalankan hingga selesai. Emulator software API 30 tanpa KVM tidak selesai boot dan dihentikan. SQLite/Keystore/SAF, lifecycle/process-kill, IME, gesture/predictive Back, dan safe areas masih memerlukan perangkat. Lihat [ANDROID](ANDROID.md).
- **Provider asli:** tidak tersedia kredensial, jadi tidak ada hasil authenticated model discovery/generation, CORS/quota, narasi multi-putaran, kualitas memori, atau evaluasi kepatuhan agensi yang diklaim.
- **Windows asli:** lihat [WINDOWS](WINDOWS.md).
- **Kapasitas/keamanan:** disk-full/quota fault injection, very-large database/import, dependency supply-chain audit, penetration testing, dan review kriptografi menyeluruh belum dilakukan.
- **Aksesibilitas/performa:** belum ada sertifikasi WCAG, TalkBack/screen-reader matrix, pengujian semua palette custom, atau benchmark Android low-end.
- **Rilis:** GitHub Actions belum dijalankan; tidak ada remote/push, release pemilik, atau keputusan lisensi.

## Menjalankan ulang

```sh
npm ci
npm run format:check
npm run typecheck
npm test
npm run test:scripts
npm audit --audit-level=low
npx playwright install chromium
npm run test:e2e
npm run build
npm run android:sync
```

Linux membutuhkan library sistem Chromium. Pada lingkungan QA ini library dipasang rootless dan `LD_LIBRARY_PATH` khusus dipakai; path QA bukan requirement laptop pengguna. Android: `cd android`, lalu `./gradlew :app:testDebugUnitTest :app:assembleDebug :app:assembleDebugAndroidTest`; jalankan `:app:connectedDebugAndroidTest` hanya saat perangkat benar-benar siap.
