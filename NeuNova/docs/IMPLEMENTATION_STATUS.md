# Ledger implementasi dan penerimaan

Versi alpha, **bukan pernyataan semua kebutuhan produksi selesai**. Implemented berarti terdapat jalur kode/data/UI nyata. Bukti otomatis di bawah memakai fixture atau perilaku lokal, bukan sertifikasi kecerdasan provider maupun hardware Android.

## 15 kemampuan wajib

|   # | Kapabilitas            | Input → perilaku nyata                                            | Bukti otomatis                             | Batas tersisa                                          |
| --: | ---------------------- | ----------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------ |
|   1 | Dynamic personality    | Sinyal T3 dengan bukti → trait NPC terbatas → konteks T1          | Tes orchestration dan world                | Kualitas inferensi live; bukan model psikologi manusia |
|   2 | Relationship evolution | Evidence → trust/affinity terbatas → graph/konteks                | Dedup, scope, dan bounds                   | Editor relasi antar-NPC lebih kaya                     |
|   3 | Living world           | Tick/catch-up lokal → rutinitas, kondisi, event                   | Schedule, pause, consequence               | Tidak ada background service Android                   |
|   4 | Emotional continuity   | Emosi/stress tersimpan → konteks berikutnya                       | Sinyal T3 dan world decay                  | Nuansa serta sinyal bertentangan belum diuji live      |
|   5 | Consequence engine     | Waktu jatuh tempo + efek → mutasi dunia atomik                    | Delayed consequence                        | Usulan konsekuensi otomatis masih rencana              |
|   6 | Knowledge boundaries   | Fakta yang dipelajari terpisah dari secret → known-only prompt    | Scope dan larangan transfer fakta otomatis | Kepatuhan LLM tidak dapat dijamin mutlak               |
|   7 | Scene director         | Pola panjang/pertanyaan respons → instruksi pacing                | Tes fungsi naratif                         | Heuristik, bukan perencanaan drama lengkap             |
|   8 | Dialogue naturalizer   | Pembuka berulang → instruksi variasi                              | Tes repetitive openings                    | Gaya bahasa perlu evaluasi provider asli               |
|   9 | Consistency checker    | Overlap/negasi proposal dan respons → warning/uncertainty         | Tes kontradiksi                            | Bukan pembuktian logika semantik                       |
|  10 | Adaptive context       | Aturan wajib + ranking + budget/history reserve → prompt terbatas | Scope, retrieval, overflow                 | Embedding, kompresi, explicit cache belum ada          |
|  11 | NPC schedules          | Rentang waktu termasuk lintas tengah malam → aktivitas/lokasi     | Schedule/world                             | Peringatan overlap editor belum ada                    |
|  12 | Relationship graph     | Relasi tersimpan → SVG node/edge termasuk pemain                  | Data relasi yang sama dengan konteks       | Interaksi graph/a11y perlu tes lebih dalam             |
|  13 | World tracker          | Jam/lokasi/kondisi/timeline tersimpan dan dapat diedit            | Tick, pause, effects                       | Ekstraksi scene state otomatis belum ada               |
|  14 | Narrative recall       | Relevansi query → maksimal empat event yang terjadi               | Recall/context                             | Ranking lexical, bukan pencarian semantik              |
|  15 | Self-review            | Heuristik respons → warning terlihat, tanpa rewrite diam-diam     | Agency/repetition tests                    | Tidak mendeteksi semua pelanggaran                     |

## Lima modul tambahan

Batas kenyamanan, benang terbuka, dadu terverifikasi, ledger inventaris, serta checkpoint/cabang mempunyai UI, state persisten, service/konteks, dan tes. [AI_EXPANSION](AI_EXPANSION.md) memuat 12 kandidat dan alasan pemilihan. Ini modul hybrid lokal→konteks AI, **bukan lima model atau agen otonom tambahan**.

## Pembaruan alpha.2

Input key memakai satu kolom JSON, default 13 stage × 3 provider, tanpa kelompok Cortex. Jumlah stage dinamis; T14/T15 dapat diimpor tanpa rebuild. Nilai key hanya di vault, bukan database konfigurasi. [Detail dan batas aman](BULK_API_KEYS.md).

## Fungsionalitas aplikasi

| Kelompok             | Implementasi tersedia                                                                        | Partial / belum terverifikasi                                       |
| -------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Home/navigasi/desain | Brand/art/font lokal, sembilan layar, responsif, enam tema                                   | Audit aksesibilitas/kontras dan matriks perangkat lengkap           |
| Sesi                 | CRUD, cari/urut, resume, lima mode clone, arsip/hapus, profil, draf/journal                  | Conflict UI untuk editor bersamaan di beberapa tab                  |
| Chat                 | Streaming, stop, RP/OOC, edit/hapus/salin, regenerate terakhir, preview konteks, virtual DOM | Provider live; fixture browser bukan bukti API asli                 |
| Karakter/stories     | CRUD multidimensi, koleksi→sesi, lore per bagian, rules, preset engine/relasi JSON           | Avatar karakter dan editor preset trait/schedule yang kaya          |
| Lore                 | Kategori, cari/ganti, undo/redo, history/restore, paket, ranking/dedup, batas keras          | Bulk rename/delete kategori, drag ordering, UX transfer terpandu    |
| Memori               | Dua layer, cadence, schema/caps/protection, versi/log/restore, pencarian                     | Kualitas konsolidasi semantik dan biaya live                        |
| AI control           | 39 slot, tiga task yang dieksekusi, route, timeout/retry/fallback, gate, override sesi       | Nama task lain adalah hook ekstensi; cache/kompresi belum ada       |
| Dunia                | Clock, jadwal, facts, emosi/trait, graph, delayed effects                                    | Continuous idle AI sengaja tidak dibuat                             |
| Monitor              | Usage/error/queue nyata, filter, CSV, retensi                                                | Dashboard sisa kuota akun/provider                                  |
| Paket                | Schema 1, 25 MiB/30.000 records, remap, consent reset, checkpoint                            | Export key terenkripsi dan arsip ZIP aset tidak didukung            |
| Browser storage      | IndexedDB v2, scope/transaction, Web Locks, BroadcastChannel                                 | Paging database besar, quota resilience lintas perangkat            |
| Android              | Capacitor 8, Java SQLite/Keystore/SAF, Back, icon/splash                                     | Runtime instrumentation/perangkat, keyboard, predictive Back        |
| Windows              | Lima batch script, Node launcher, health/reuse, cleanup whitelist                            | Windows CMD/Chrome asli                                             |
| Distribusi           | Lockfile, dokumentasi, panduan Git, workflow CI                                              | Pilihan lisensi, signing pemilik, remote GitHub/push, store release |

Artefak dan hasil tes final dicatat di [TESTING](TESTING.md); roadmap menyimpan pekerjaan lanjutan, bukan menghapus kebutuhan yang belum selesai.

## Interpretasi yang benar

- Node READY berarti konfigurasi siap, **bukan** model/key telah diuji.
- Nol usage berarti belum ada request tercatat, bukan AI gratis. Biaya kosong berarti tidak diketahui, bukan `$0`.
- Fixture hanya berada di `tests/`; template pembuka lokal bukan jawaban AI.
- Consent default false dan tidak dipulihkan otomatis dari backup.
- Kapasitas memori 20/5 adalah maksimum, bukan target pengisian.
- Paket aset tidak memperoleh akses ke key atau memori privat sesi lain.
- Source/APK alpha untuk trial tidak sama dengan pemenuhan seluruh acceptance produksi.
