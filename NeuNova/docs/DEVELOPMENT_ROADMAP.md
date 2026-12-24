# Roadmap fase 0–16

Implementasi berjalan progresif dengan typecheck dan tes. Keberhasilan build saja tidak membuat sebuah fase selesai. Stack aktual adalah **Vite 7 / Capacitor 8**, diperbarui setelah audit dependensi.

|                Fase | Hasil saat ini                                                     | Penerimaan berikutnya                                             |
| ------------------: | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
|        0 · Analisis | Domain/contracts, agency, consent, scope, rencana bertahap         | Validasi akhir kebutuhan dengan pemilik                           |
|      1 · Foundation | TypeScript strict, schema, repository, IndexedDB/SQLite migrations | Fixture migrasi versi lama dan konflik multi-tab lebih luas       |
|          2 · Visual | Brand/art lokal, sembilan layar, enam tema, responsif              | WCAG/TalkBack, orientasi, ukuran teks besar                       |
|            3 · Sesi | CRUD, lima clone mode, arsip, paket, profil, draf/journal          | Trial Windows nyata, concurrent editor, database besar            |
|            4 · Chat | Streaming/abort, actions, OOC/agency, preview, virtualisasi        | Live provider, cerita panjang, profil memori 20.000 pesan         |
|        5 · Provider | HTTP/SSE nyata, model discovery/test, retry, accounting            | ID akun, CORS, kuota, dan error live                              |
|      6 · Orkestrasi | 39 logical slot, route/gate/queue, epoch, persistence              | Global gate lintas tab dan kebijakan auto-resume yang lebih kaya  |
|          7 · Memori | Kapasitas 20/5, cadence, extract/validate, versi/restore           | Kontradiksi/merge semantik dan benchmark biaya                    |
|            8 · Lore | 54.000 karakter, sections/editor/versions/ranking/dedup            | Bulk kategori/order/transfer dan ranking semantik                 |
|  9 · Dunia/karakter | Cast, jadwal, relasi, efek, state, sinyal T3                       | Usulan world state dengan review pengguna, rich presets           |
|     10 · 15+5 modul | Primitive hybrid nyata, controls/tests, evaluasi kandidat          | Skenario acceptance pada model asli, bukan klaim kecerdasan penuh |
|        11 · Monitor | Usage reported/estimated, CSV/filter/retensi, job/log              | Metadata kuota akun, alert budget, agregasi biaya diagnostik      |
|        12 · Library | Paket lokal, edit/preview/impor/ekspor                             | Transfer selektif terpandu dan editor gambar aset                 |
|        13 · Android | Native SQLite/Keystore/SAF/Back; APK debug/test dapat dibangun     | **Runtime perangkat wajib**: SQL, key, IME, gestures, insets      |
|        14 · Windows | Lima script, readiness, reuse, cleanup                             | **Windows 10/11 wajib**: CMD/Chrome, path spasi, missing deps     |
| 15 · Tests/performa | Unit/integrasi/RTL/browser/Java host dan audit dependensi          | Device benchmark, recovery, huge imports, audit aksesibilitas     |
|     16 · Distribusi | Dokumentasi, source, build debug, instruksi Git/CI                 | Lisensi, signing, secret review, remote/push, store acceptance    |

## Pekerjaan sesudah alpha.2

1. Jalankan `run.bat` pada laptop Windows pemilik; uji restart, pembukaan Chrome, no-key flow, dan backup.
2. Uji Android API 24/30/33/36 dengan WebView terkini: instrumentation, Keystore, SAF, Back tombol/gestur dari kedua sisi, predictive Back, keyboard, pause/process-kill.
3. Masukkan key privat **melalui UI**, pilih model yang tersedia, lalu verifikasi T1/T2/T3, usage, cancel, kuota, dan scope. Jangan mengirim key ke source atau laporan bug.
4. Uji roleplay multi-putaran: larangan forced player actions, pesan `-`, kontradiksi, source evidence, serta memori protected.
5. Tambah indexed paging, subscription selektif, snapshot processing off-main-thread; ukur sebelum mengklaim performa.
6. Perkaya manajemen kategori lore, avatar karakter, rich presets, dan workflow revisi percakapan bercabang.
7. Evaluasi semantic retrieval, context compression, dan provider cache berdasarkan capability discovery nyata.
8. Uji disk-full, restore rollback, dan encrypted export dengan review kriptografi yang layak; jangan membuat jaminan keamanan sendiri.
9. Putuskan lisensi/signing/repository, kemudian release candidate dan changelog.

## Definisi alpha

Alpha adalah aplikasi lokal yang dapat dipakai dengan jalur data/fitur yang dapat diuji. Produksi memerlukan acceptance perangkat, provider live, aksesibilitas, dan keamanan yang masih terbuka. [Ledger implementasi](IMPLEMENTATION_STATUS.md) menjelaskan partials secara eksplisit.

## Selesai pada alpha.2

Koreksi input kredensial: satu kolom JSON, 13 stage × 3 key tanpa Cortex terpisah, stage dinamis, bulk vault, pemakaian key per stage, serta regresi 39→45 key. Kebutuhan runtime perangkat/provider live di atas tetap terbuka.
