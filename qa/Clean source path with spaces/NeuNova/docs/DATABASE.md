# Database dan isolasi

## Driver

- Browser: `neunova-local`, IndexedDB v2. Store per entity, `updatedAt`, `sessionId`, `sessionCreated` index pesan. Transaksi spanning store untuk operasi gabungan. Migrasi additive; tidak pernah auto-reset saat gagal.
- Android: `neunova-local.db`, SQLite schema v2, WAL, foreign_keys ON. Setiap tabel memiliki `id`, `session_id`, `updated_at`, `payload` JSON tervalidasi TypeScript. Index scope dan modified time. FK ke sessions dengan cascade/deferred. Keuntungan: adapter seragam; kekurangan: field payload selain indeks perlu decode/filter JS.

| Kelompok       | Tabel                                                       |
| -------------- | ----------------------------------------------------------- |
| Identitas/sesi | profiles, sessions, session_profiles                        |
| Karakter       | characters, character_traits, relationships                 |
| Percakapan     | messages                                                    |
| Lore           | lore_entries, lore_categories, lore_versions                |
| Memori         | long_memories, short_memories, memory_versions, memory_logs |
| Dunia          | world_states, npc_states, npc_schedules, world_events       |
| AI             | ai_configs, api_providers, node_configs, task_queue         |
| Observabilitas | token_usage, request_logs                                   |
| Koleksi/UI     | imported_assets, themes, app_settings, backups              |

`characters`, `ai_configs`, `backups` bisa global atau scoped; `repo.all` hanya menampilkan yang global. Semua tabel owned lain wajib `forSession` atau `get(..., sessionId)`. Orang tua harus ada sebelum commit. Import memeriksa ID duplikat lintas tabel, scope, mandatory character/reply references, snapshot nested memory, ukuran dan kapasitas.

## Kepemilikan dan referensi

Session profile adalah salinan saat dibuat; `useGlobal` opt-in membaca global terbaru. Duplikasi meremap hanya field ID/referensi, **bukan teks cerita**. ID baru untuk row/thread/resource. Mode no-history membersihkan evidence dan menandai memori belum pasti; mode lore/config/no-memories membuang kelompok yang tepat. Referensi historis ke pesan yang sengaja dihapus boleh tidak ter-resolve, tetapi tidak boleh menunjuk data sesi lain. Karakter hapus membersihkan NPC/schedule/graph/effects, tidak menghapus pesan historis.

`character_traits` disediakan sebagai tabel ekstensi; trait aktif saat ini berada di `npc_states.traits`. `ai_configs` dan `themes` disediakan untuk pertukaran/preset, sedangkan konfigurasi aktif global berada di `app_settings`, override di sessions. Ini bukan klaim semua tabel memiliki editor independen.

## Atomisitas

Session creation, import, memory change+version+log, world tick+effects, resource change+event dilakukan atomik. `Repository.locked` serialisasi domain commands (`session:`, `memory:`, `lore:`, `world:`). SQLite plugin membatasi transaction count, table whitelist, parameter binding; tidak menerima SQL bebas. Source IDs, snapshot, dan parent references divalidasi di service/import. SQL FK per karakter/memori belum diimplementasikan karena payload JSON; enforcement session tersedia native.

## Retensi dan backup

Usage/logs default masing-masing 3.000 secara global; configurable. Automatic memory versions dibatasi default 100 per sesi; log corresponding ikut dipangkas. Manual memory versions dan deletion lore history dipertahankan untuk reversibility. Lore edit history default 100, deletion snapshots tidak dipangkas. Existing active memory tidak pernah dibuang otomatis hanya karena menurunkan kapasitas.

Backup schema 1, JSON maksimal 25 MiB/30.000 records; full/session/character/story/lore. Credentials/jobs/checkpoint-recursion tidak diekspor. Full backup berisi konfigurasi, provider-health metadata, stories dan semua session. Restore selalu sesi baru; global restore opt-in dan **consent reset false**. Checkpoint maksimal 12 juta karakter dan fork, bukan overwrite. Snapshot bukan enkripsi.

## Migrasi berikutnya

Tambah versi integer saat schema SQL/index berubah. Native v1→v2 menambah indexes; IDB upgrade menciptakan stores/index baru tanpa menghapus. Uji fixture database versi sebelumnya, transaction failure, quota/full disk. Field Zod baru wajib default/optional untuk kompatibilitas. Schema package major yang tidak didukung ditolak. File raw SQLite tidak diimpor, hanya paket tervalidasi.
