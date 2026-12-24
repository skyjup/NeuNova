# Ekspansi AI: 12 kandidat → 5 modul terpilih

## Definisi

“Kapabilitas AI” di sini berarti modul dalam ekosistem naratif yang memberi state/constraint/data terverifikasi kepada AI, **bukan selalu LLM call tambahan**. Local-first hybrid dipilih agar 20 kapabilitas tidak berubah menjadi 20 request tiap pesan. Modul ini berbeda dari 15 kemampuan wajib: bukan sekadar mengganti nama scene director/memory/graph/recall. Tidak ada model evaluation score yang direkayasa; penilaian berikut desain engineering kualitatif.

## Kandidat dan trade-off

Skala kelayakan/UX 1–5 adalah penilaian desain, bukan hasil studi pengguna. Token “+0 call” berarti masuk konteks bila relevan, bukan tidak menambah token sama sekali.

| Kandidat                             | Masalah baru                                                | Kelayakan | Tambahan token/biaya                       | Nilai UX | Keputusan                           |
| ------------------------------------ | ----------------------------------------------------------- | --------: | ------------------------------------------ | -------: | ----------------------------------- |
| Batas kenyamanan / fade-out contract | Konten melewati preferensi pemain                           |         5 | +0 call, teks wajib ≤2.000 karakter        |        5 | **Pilih**                           |
| Benang cerita terbuka                | Pertanyaan/tujuan tenggelam tanpa harus jadi faktual memory |         5 | +0 call, unresolved titles                 |        5 | **Pilih**                           |
| Dadu peluang terverifikasi           | LLM mengarang hasil kebetulan                               |         5 | +0 call, event recall kecil                |        4 | **Pilih**                           |
| Inventaris/ekonomi otoritatif        | LLM mengubah jumlah secara inkonsisten                      |         5 | +0 call, ledger konteks                    |        5 | **Pilih**                           |
| Checkpoint/cabang kemungkinan        | Eksperimen cerita merusak jalur utama                       |         5 | +0 call saat fork                          |        5 | **Pilih**                           |
| OOC negotiation wizard               | Konflik arah cerita                                         |         4 | Satu request opt-in                        |        4 | Rencana; belum UI                   |
| Peta geografis procedural            | Orientasi spasial                                           |         3 | Struktur world + rendering + optional call |        4 | Rencana, hindari map palsu          |
| Voice of character TTS               | Akses audio                                                 |         3 | Layanan/key/biaya baru                     |        3 | Ditunda, bukan placeholder          |
| Sandbox percakapan NPC-versus-NPC    | Menguji cast tanpa pemain                                   |         3 | Banyak call; risiko cost                   |        3 | Ditunda                             |
| Translation preserving canon         | Roleplay multibahasa konsisten                              |         3 | +request per translate                     |        3 | Ditunda                             |
| Semantic timeline search             | Pencarian lintas 2.000 turn                                 |         3 | Embeddings/index/latency                   |        4 | Rencana; retrieval sekarang lexical |
| Lore contradiction proof graph       | Relasi fakta logic                                          |         2 | Ontology/extraction/false positives        |        4 | Riset; tidak mengklaim solved       |

## 1. Batas kenyamanan

- **Purpose/problem:** kontrak preferensi konten yang tidak tersamarkan di lore. Bukan moderasi universal atau jaminan LLM.
- **UX:** Inspector → Penceritaan → Batas & preferensi, Save. Global/session feature switch.
- **AI/local/provider:** `boundaryInstructions` mengubah nilai lokal menjadi mandatory context; T1 diperintahkan fade out/OOC clarification/never infer consent. Tidak membutuhkan T2/T3/call baru.
- **Memory/DB:** `sessions.boundaries` terpisah dari factual memory, tidak diekstrak sebagai fakta dunia. Copy/fork preserve by value.
- **UI/architecture:** StoryTools → updateSession → context builder; core agency tidak bisa dimatikan meski modul boundaries off.
- **Cost/performance:** ≤2.000 karakter input tambahan, budget wajib; terlalu besar menolak request secara eksplisit.
- **Failure:** model masih dapat melanggar; UI menjelaskan, pengguna stop/edit/regenerate/OOC. Tidak menyebut filter sempurna.
- **Tests:** domain-services mandatory inclusion, disabled omission; core rules tetap. Live safety evaluation belum dilakukan.

## 2. Benang terbuka

- **Problem:** objective/question bukan established fact dan bukan relationship evolution. Melacak kemungkinan tanpa memaksakan ending.
- **UX:** tambah judul, resolve/reopen, hapus dengan confirm. Hanya unresolved masuk konteks.
- **AI/local:** `threadsContext` memberi T1 daftar “not mandatory outcomes”; AI tidak diam-diam menambah/resolve thread. Local authoritative edit.
- **DB:** `sessions.threads[]` memiliki ID/title/resolved, maksimum 100. Backups/remap nested IDs.
- **Memory:** berdampingan tetapi tidak otomatis menjadi confirmed memory; source tetap kebutuhan user.
- **Cost:** titles ≤200 karakter tiap item, optional budget; +0 call.
- **Failure:** bisa terlewat karena budget; preview menunjukkan optional omission. Tidak auto-mengulang semua thread ke output.
- **Tests:** resolved exclusion, context inclusion, duplicate/fork remapping. UX belum studi pengguna.

## 3. Dadu cerita terverifikasi

- **Problem:** AI tidak sumber randomness terpercaya. Dadu memilih hasil peluang, bukan aksi/perasaan/keputusan pemain.
- **UX:** pilih D4…D100, threshold dalam rentang, tulis label, lempar. Outcome terlihat dan tercatat di timeline.
- **Local/AI:** `crypto.getRandomValues` rejection sampling menghindari modulo bias. T1 dapat membaca event via narrative recall jika relevan; label menyatakan hasil tidak menentukan tindakan pemain.
- **DB/memory:** world_events occurred/tanpa effects, description asal lokal; tidak ada imagined source message atau fake API usage.
- **Cost/performance:** +0 call, O(1) random with bounded practical retries; recall hanya beberapa event relevan.
- **Failure:** invalid sides/threshold rejected; model tidak boleh mengubah numeric result. Hasil tidak otomatis wajib dikirim jika query tak relevan—preview konteks dan OOC bisa membawa referensi.
- **Tests:** bounds/fixed sample/threshold rejection, no-agency language, world event behavior. Randomness bukan alat perjudian/security key generation.

## 4. Ledger inventaris

- **Problem:** counter/delta bukan memori paragraf; LLM tidak boleh belanja koin atas nama pemain.
- **UX:** tambah resource dan delta +/−; total terlihat, negative rejected. Setiap mutasi memakai user action.
- **Local/provider:** authoritative transaction; `resourcesContext` memberi T1 jumlah dan instruksi no invented spending/gains. Tidak ada T2/T3 mutasi ledger.
- **DB:** sessions.resources + world_events tercatat atomik, scope lock mencegah lost update concurrent. ≤100 item.
- **Memory:** fact extractor bisa menyebut peristiwa, tapi sumber numeric utama ledger. Tidak baca inventory sesi lain.
- **Cost:** +0 call, optional input list; no network load saat edit.
- **Failure:** invalid/negative/infinite delta rejected; transaction rollback tidak meninggalkan event tanpa perubahan atau sebaliknya. Nama canonical case-insensitive.
- **Tests:** concurrent +2/+3 = 5, menolak −6 dan mempertahankan 5, jumlah event 2, context/inactive switch.

## 5. Checkpoint & cabang

- **Problem:** safely explore alternate paths/regenerate older continuity; distinct dari self-review/recall yang hanya melihat isi.
- **UX:** “Simpan momen ini” saat tidak streaming; nama, timestamp, buat cabang. Hapus confirm. Tidak menimpa original.
- **AI/local:** snapshot/fork lokal, setelah fork T1 membaca baru; future T2/T3 jobs mendapat scope/epoch berbeda. Tidak ada “AI prediction” palsu.
- **DB:** `backups.type=checkpoint`, data JSON ≤12 juta karakter; package validates/remaps IDs, streams rejected, jobs/key/nested backups excluded. Semua memories/world/lore/profile disalin.
- **Cost/performance:** +0 call snapshot/fork. JSON snapshot size berbanding data, bisa mahal pada sesi besar; UI menolak oversized dan menyarankan export.
- **Failure:** validation/space failures terlihat; original utuh; credential tidak ikut. Import metadata lama/unknown schema ditolak.
- **Tests:** fork ID berbeda/judul original tetap utuh, streaming blocked, full validation and session isolation roundtrip. Giant snapshots/mobile low-memory belum dibenchmark.

## Acceptance

Lima modul punya persisted data, UI controls, context/service behavior, tests, disable/config path. **Bukan** lima autonomous agents sepenuhnya; auto suggestions/wizards tetap roadmap. Keharusan user authority mengalahkan automasi yang mengarang outcome. Tidak ada perbandingan model/kualitas live yang diklaim berhasil.
