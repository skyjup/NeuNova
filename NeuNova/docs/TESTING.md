# Bukti pengujian — 0.1.0-alpha.2

**23 Desember 2026 (UTC).** Pembaruan ini memusatkan key API pada satu kolom JSON dan membuat stage dinamis. Semua tes memakai data uji, bukan key pengguna. Tidak ada pengujian terautentikasi ke provider asli atau hasil runtime native yang diklaim.

## Hasil terbaru

| Pemeriksaan                                        | Hasil                                    | Batas bukti                                                                                   |
| -------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| TypeScript strict                                  | PASS                                     | Seluruh source dan kode tes TypeScript                                                        |
| `npm run format:check`                             | PASS                                     | Source/script/tes/config yang dicakup Prettier                                                |
| `npm test`                                         | **88/88 PASS**, 7 file, 9,22 s           | Fixture unit/integrasi/UI; dijalankan bersamaan dengan build Android                          |
| `npm run test:scripts`                             | **3/3 PASS**                             | Minimum Node, cleanup whitelist, health identity/error                                        |
| `npm run test:e2e`                                 | **10/10 PASS**, 46,1 s                   | Chromium headless, tanpa retry; desktop dan viewport 390 px                                   |
| `npm audit --audit-level=low`                      | **0 advisory ditemukan**                 | Audit point-in-time, bukan jaminan bebas kerentanan                                           |
| Production web build                               | PASS · 1.815 modul                       | Warning komentar PURE Zod nonfatal                                                            |
| Capacitor sync                                     | PASS                                     | Aset terbaru disalin; bridge logging tetap dimatikan                                          |
| Gradle debug APK + Java host + instrumentation APK | **PASS · 31 s, 142 task**, 37 dieksekusi | APK dibangun; instrumentation dikompilasi, tidak dijalankan                                   |
| Java host `SchemaGuardTest`                        | **2/2 PASS**                             | Whitelist dan identifier SQL; bukan SQLite Android runtime                                    |
| Signature debug APK                                | PASS                                     | Debug tooling, bukan signing release pemilik                                                  |
| Aset APK dibanding `dist`                          | PASS · 39 file identik                   | Tidak ada dev-server URL dalam config native                                                  |
| Production UI bulk input                           | PASS                                     | Desktop/mobile tanpa overflow; nol page error dan request eksternal pada alur template kosong |

Durasi bukan benchmark perangkat. Lingkungan: Linux, Node 22.23.5/npm 10.9.9, Java 21, Vite 7.3.8, Capacitor 8.7.2, Playwright 1.66.1, SDK/build tools 36, Gradle 8.14.3.

## Tes khusus pembaruan

Delapan tes `stage-import.test.ts` memeriksa:

1. Satu JSON 13 triplet = 39 key; template tanpa `cortex`; ringkasan tidak berisi secret.
2. T14/T15 dan stage nonberurutan diterima; angka label `architecture` yang tertinggal tidak mengunci jumlah stage.
3. Format salah, tipe salah, nomor stage ganda, dan properti Cortex ditolak tanpa mengutip key ke error.
4. Semua key dipetakan ke vault provider/stage; database/backup tidak menyimpan nilainya; tidak ada request jaringan saat impor.
5. Merge T14/T15 mempertahankan key lama; string kosong bukan penghapusan; node dinamis lolos backup/restore.
6. Key stage bertahan melalui round-trip vault terenkripsi; import diblok ketika vault terkunci; key legacy tetap dapat dibaca.
7. Commit konfigurasi gagal → key dikembalikan ke snapshot sebelumnya.
8. Gagal menulis ciphertext karena storage error → tidak menerbitkan sebagian perubahan di memori.

Dua tambahan tes orchestration memeriksa **key yang benar-benar diteruskan ke adapter**, bukan hanya jumlah kartu: Gemini memakai T1→T14→T15, OpenRouter/Groq memakai key provider yang sesuai, usage/log mencatat stage tanpa secret; retry 429 tetap pada key stage yang sama dan tidak berputar mencari key lain.

Tes browser tambahan memeriksa: satu kolom JSON → simpan 39 key → perluas ke 45/T15 → kolom dibersihkan → aktifkan encrypted vault → reload/unlock → 45 key kembali tersedia → Cortex menampilkan 15 node per provider. Tidak ada request provider sepanjang impor. Fixture streaming browser juga sekarang memasukkan key melalui kolom JSON, lalu menjalankan pipeline generasi dengan SSE fixture.

## Cakupan regresi

| Kelompok         | Jumlah |
| ---------------- | -----: |
| Foundation       |     10 |
| Provider/naratif |     16 |
| Domain services  |     29 |
| Security/vault   |      6 |
| Stage import     |      8 |
| Orchestration    |     17 |
| UI               |      2 |

Sembilan alur browser lama tetap lulus: navigasi/responsif; lore/draf/profil setelah reload; clone/rename/archive/restore/delete; no-key/zero request; backup sebagai salinan; fixture streaming/usage; virtualisasi 1.000 pesan; invalidation lintas tab; enam tema dan ukuran teks persisten. Fixture usage 123 input/19 output/142 total tetap data uji, bukan penggunaan akun pengguna.

## Native dan distribusi

Tes instrumentation lama untuk SQLite dan Keystore tetap tersedia. Ditambahkan tes batch key T14/T15 serta penolakan batch invalid tanpa perubahan parsial. **Total tiga tes instrumentation dikompilasi, belum dieksekusi di perangkat.** Emulator software tanpa KVM sebelumnya gagal menyelesaikan boot; tidak dicoba ulang sebagai bukti palsu.

`docs/screenshots/api-bulk-*` diambil dari build produksi dengan template kosong. Capture tidak mengandung key pengguna. Cortex diperbarui ke hitungan stage dinamis. Home/chat tidak dirombak.

Pengujian launcher cold start/reuse/foreign port/SIGINT serta source ZIP bersih versi alpha.1 tetap menjadi bukti historis untuk script yang tidak berubah; lihat [TESTING_ALPHA1](TESTING_ALPHA1.md). Itu **bukan** pengujian Windows CMD/Chrome asli atau bukti hasil yang baru dijalankan untuk versi lain.

## Belum terverifikasi

- Windows 10/11 asli, Chrome GUI, dan Ctrl+C batch.
- Provider live, ID model/kuota/CORS akun, kualitas narasi/memori.
- Android runtime SQLite/Keystore batch/SAF, IME, lifecycle/process-kill, gesture/predictive Back, dan safe areas.
- Aksesibilitas lengkap, database sangat besar, ribuan stage/performa perangkat low-end, penetration testing dan power-loss atomicity lintas database/vault.
- GitHub Actions/push/release, pilihan lisensi, signing rilis pemilik.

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
npm run android:sync
cd android
# Windows: gradlew.bat; Linux/macOS: ./gradlew
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:assembleDebugAndroidTest
```

Perangkat yang siap diperlukan untuk `:app:connectedDebugAndroidTest`. Jangan menganggap kompilasi test APK sebagai hasil lulus runtime.
