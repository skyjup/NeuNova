# Orkestrasi AI

## Penamaan stage pada alpha.2

T1/T2/T13/T14 sekarang adalah nomor **stage**, masing-masing berisi Gemini/OpenRouter/Groq. Bukan satu provider per T. Default 13 stage = 39 key; tidak ada key Cortex terpisah. Impor menambah stage dinamis dan executor memakai key sesuai stage. Lihat [BULK_API_KEYS](BULK_API_KEYS.md). Route enum internal `t1`, `t1-t2`, dll tetap dipertahankan untuk kompatibilitas data lama; UI menampilkan nama provider, bukan mencampurkannya dengan nomor stage.

## Tugas nyata dan slot logis

Gemini adalah satu-satunya narator. OpenRouter mengekstrak/mengkonsolidasi memori panjang. Groq menangani memori pendek dan sinyal NPC berbatas. Awal 39 slot (13 stage × 3 provider); stage dinamis dapat ditambahkan lewat JSON. T1 aktif pada instalasi baru, dan impor mengaktifkan stage yang terisi. Slot lain adalah konfigurasi routing/extensibility; nama task belum berarti jalur request otomatis tersedia. Untuk menjadi kandidat nyata, task harus cocok `narration`, `long-memory`, `short-memory`. Metadata JSON hanya metadata, tidak dieksekusi atau diteruskan sembarang ke API.

Route `t1`, `t1-t2`, `t1-t3`, `t1-t2-t3` + cadence menghindari panggilan tidak perlu. Default long setiap 5 completed rounds, short setiap 2 user messages yang memiliki assistant complete. `-` tetap pesan pengguna lengkap tanpa aksi baru. Respons gagal/cancel/template opening tidak menambah putaran. T1 selesai dulu; T2/T3 maintenance tidak memblok UI. Saat keduanya jatuh tempo pada round sama, T2 sebelum T3; worker serial.

## Request executor

Prioritas node tertinggi yang aktif, task sesuai, dan key tersedia; giliran antarstage setara untuk request berikutnya. Retry/error tidak berpindah key. Model precedence: session override → node model → provider default. Fallback provider-config dari daftar eksplisit, tidak mengarang compatibility. Node timeout/retry/budget dibatasi lagi engine. Global runtime concurrency default 2, provider 1, gate abortable/FIFO dalam priority (narration didahulukan). Generasi per sesi maksimal 1, termasuk Web Lock browser. Banyak tab tidak memiliki satu shared global gate; batas provider account lintas-tab masih perlu satu shared worker bila diperlukan.

States node: READY (konfigurasi siap, bukan API terbukti online), WORKING, PENDING, DISABLED, LIMIT, ERROR. Health “tes terakhir berhasil” berasal request nyata. Node config yang disunting saat bekerja tidak dikembalikan ke snapshot lama oleh status update. Logs direduksi/redacted dan tidak menyimpan prompt/key.

## Queue

`task_queue` menyimpan session/provider/task/status/round/continuityEpoch/attempts/source IDs. Dedupe round+epoch+task; source pasangan lengkap. Worker mengambil state terkini, memeriksa consent/background/routing/epoch, JSON schema/evidence/cap, lalu apply. Batas sumber/context gagal secara eksplisit, tidak memotong fakta diam-diam. Pending/running job dapat dibatalkan dari Cortex. Failed dapat dicoba manual maksimal 5 job attempts. Cancelled/complete bukan default replay. Tidak ada background service saat app mati; buka Cortex untuk melanjutkan pending/failed.

## Konteks adaptif

Aturan inti/agency → identity → sampai 6 karakter terpilih → mandatory lore/boundaries → relevant optional lore/memory/world/director/dialogue/threads/resources/recall → selected recent history → user message. Budget 12.000 termasuk output 1.500 default; recent ≤14; reserve ≤35% input untuk history. Relevant lore ranking lexical+keyword, dedup exact normalized content. Memori uncertainty/source/confidence eksplisit. NPC knowledge hanya diketahui, secrets tidak otomatis menjadi public knowledge. Optional body measurements/metadata dipilih jika key relevan. Aturan wajib yang melebihi budget memberi error dan tidak dipangkas.

Yang tidak diimplementasikan: embedding semantic retrieval, server-side cache creation, summarization/compression requests otomatis, token-perfect tokenizer. Provider-reported cached tokens dicatat; itu tidak berarti aplikasi membuat cache sendiri.

## 15 kemampuan wajib

Lihat matriks IMPLEMENTATION_STATUS untuk input→state→output/test setiap modul. Sebagian besar hybrid heuristik/provider-context, bukan 15 panggilan per turn. Self-review/consistency hanya warnings. Tidak ada jaminan AI patuh absolut; edit/regenerate/OOC tersedia. Jika agency dilanggar, jangan menyebut tindakan itu keputusan pemain yang sah atau menjadikannya confirmed memory tanpa bukti.
