# NeuNova

**Your story. Alive.** Ekosistem roleplay AI local-first untuk Chrome desktop dan Android, dengan satu codebase React + TypeScript.

**Versi: 0.1.0-alpha.2 · desktop trial, bukan rilis produksi final.** Aplikasi ini benar-benar menyimpan sesi, karakter, lore, memori, dunia, dan pengaturan. Tidak ada backend NeuNova, akun, sinkronisasi cloud, telemetri, jawaban AI palsu, atau statistik contoh. Tiga pembuka cerita bawaan adalah **template lokal**, bukan respons provider.

![NeuNova desktop](docs/screenshots/home-desktop.png)

## Mulai di Windows 10/11

1. Pasang **Node.js 22.22.2 atau LTS lebih baru** dan **Google Chrome**.
2. Ekstrak folder ini ke lokasi yang dapat ditulis, misalnya `C:\Projects\NeuNova`. Jangan jalankan langsung dari ZIP.
3. Klik dua kali **`run.bat`**. Launcher memeriksa Node/npm, menjalankan `npm ci` bila diperlukan, dan membuka Chrome **setelah HTTP health dan transform modul berhasil**.
4. Alamat tetap **`http://localhost:5173`**. Biarkan terminal terbuka; **Ctrl+C** menghentikan server. Menjalankan lagi menggunakan server NeuNova yang sama, bukan membuat duplikat.
5. Buat cerita. Semua editor, template, draf, simulasi lokal, cadangan, dan penjelajahan bekerja tanpa kunci AI. Untuk percakapan AI, buka **Pengaturan → Provider AI**, tempel JSON seluruh kunci di satu kolom **Simpan semua API**, pilih model yang benar-benar tersedia, lalu izinkan pengiriman konteks.

**Internet diperlukan untuk instalasi awal dan panggilan provider.** Bukan untuk menyimpan/membaca cerita setelah server lokal berjalan. Membuka `index.html` dengan `file://` tidak didukung. `dist/` perlu HTTP server (`npm run preview`). Browser menyimpan data per origin: `localhost`, `127.0.0.1`, port lain, dan APK tidak berbagi database. Gunakan ekspor/impor untuk memindahkan data.

Jika Chrome di lokasi khusus: `set CHROME_PATH=C:\path\to\chrome.exe`. Jika port bentrok, launcher memberi pesan dan **tidak membunuh proses lain**. `NEUNOVA_PORT` dapat diubah eksplisit, tetapi data browser pada port lama tidak otomatis ikut. Rincian: [Windows](docs/WINDOWS.md).

| Skrip            | Fungsi                                                                          |
| ---------------- | ------------------------------------------------------------------------------- |
| `run.bat`        | Pasang bila perlu → deteksi server → jalankan → buka Chrome                     |
| `install.bat`    | Instal ulang dependensi sesuai lockfile                                         |
| `build.bat`      | Typecheck + web produksi + `cap sync android`; bukan klaim APK sudah dibuat     |
| `test.bat`       | Typecheck, tes unit/integrasi, tes skrip                                        |
| `test.bat --e2e` | Ditambah tes Chromium; instal dahulu `npx playwright install chromium`          |
| `clean.bat`      | Hanya artefak build/tes; tidak menghapus cerita, source, key, atau node_modules |

Linux/macOS: `npm ci`, `npm start` (localhost), atau `npm run dev` untuk preview development pada `0.0.0.0`. Jangan paparkan server development ke internet.

## Yang tersedia

- Sesi terisolasi: CRUD, resume, rename, 5 mode duplikasi, arsip, impor/ekspor, draf + crash journal, profil fiktif independen.
- Chat streaming sungguhan: RP/OOC, `-` tanpa tindakan pemain, stop, edit/delete/copy, regenerasi respons terakhir, preview konteks. Daftar pesan memakai virtualisasi tinggi dinamis; pengujian 1.000 pesan tidak berarti jaminan performa semua perangkat.
- Lore 54.000 karakter: kategori, bagian, autosave, cari/ganti, undo/redo, versi, pulihkan, dedup retrieval, aturan wajib dipertahankan.
- Memori terstruktur: panjang ≤20/pendek ≤5 paragraf, sumber/confidence/jenis/versi/protection, ekstraksi terjadwal, usulan tervalidasi, arsip/restore/compare. Kapasitas adalah batas, bukan sasaran pengisian.
- Satu kolom JSON untuk **39 key (T1–T13 × Gemini/OpenRouter/Groq)**, tanpa key Cortex; stage dinamis T14/T15/dst. Routing selektif, prioritas, timeout/retry/fallback, pembatalan, antrean persist, dan concurrency terbatas. [Panduan impor semua API](docs/BULK_API_KEYS.md).
- NPC dan dunia: jadwal lokal, waktu, lokasi, pengetahuan, emosi/trait bersumber, relasi berbukti, graph, konsekuensi tertunda. Tidak ada AI idle-loop.
- Lima modul tambahan: batas kenyamanan, benang terbuka, dadu kriptografis, ledger inventaris, checkpoint/cabang. Modul hybrid lokal→konteks AI, bukan lima model AI terpisah. [Evaluasi 12 kandidat dan detail](docs/AI_EXPANSION.md).
- Cortex dan Token Monitor dari data nyata; input/output/cache/biaya dilaporkan atau dilabel estimasi/tidak diketahui. Tes koneksi memiliki hasil sendiri, tidak berpura-pura menjadi aktivitas sesi.
- Explore/Koleksi/komunitas paket lokal, editor karakter/stories, preset mesin/relasi, gambar dan font lokal.
- Enam tema + warna, font, ukuran, radius, wallpaper lokal, transparansi, blur, gerakan, gaya chat; sidebar/bottom nav responsif.
- Android native SQLite + Android Keystore AES-GCM + pemilih tujuan ekspor melalui Storage Access Framework, bukan IndexedDB yang dilabel ulang.

## Satu kolom untuk seluruh kunci API

Buka **Pengaturan → Provider AI** → tempel JSON → **Simpan semua API**. Template awal **T1–T13 = 39 key**, tanpa properti `cortex`. Menambah T14/T15 cukup menambah objek pada `neuron_stages`; jumlah tidak dikunci ke 13. Key kosong tidak menimpa key lama. Template aman: [API_KEYS_TEMPLATE.json](docs/API_KEYS_TEMPLATE.json); rincian: [BULK_API_KEYS](docs/BULK_API_KEYS.md).

**Key tidak ikut backup atau source ZIP.** Browser perlu vault terenkripsi untuk bertahan setelah reload. Import tidak mengirim request provider. Cortex tetap monitor, bukan tiga key tambahan.

## Provider dan privasi

Default yang diminta disimpan sebagai **ID awal yang dapat diedit**, bukan jaminan tersedia:

| Peran              | Provider   | ID awal                                                   |
| ------------------ | ---------- | --------------------------------------------------------- |
| Narator            | Gemini     | `gemini-3.5-flash-lite`, fallback `gemini-3.1-flash-lite` |
| Memori panjang     | OpenRouter | `openrouter/free`                                         |
| Analisis sementara | Groq       | `openai/gpt-oss-20b`                                      |

Di bagian **Model, pengujian & pengaturan per provider**, pilih stage lalu tekan **Ambil daftar model** lalu **Uji model** menggunakan kuncimu. Panggilan uji nyata dapat memakai kuota. Tidak ada pengujian autentik provider yang dilakukan dalam pembangunan paket ini karena tidak tersedia kredensial. Kesesuaian model/free quota/CORS perlu diverifikasi pada akun dan perangkatmu.

Konteks terpilih (profil relevan, karakter, lore, memori, riwayat terbatas) dikirim **langsung** ke provider saat kamu mengizinkan dan menggunakan AI. Data lokal bukan berarti inferensi AI offline. Browser menyimpan key di memori; vault password AES-GCM opsional tersedia. Browser tidak setara Android Keystore. Key tidak masuk source, `.env`, log aplikasi, screenshot, atau backup biasa. File cadangan cerita tidak terenkripsi. [Keamanan](docs/SECURITY.md).

## Android

Prerequisites: **JDK 21**, Android Studio/SDK **36**, build tools 36, platform tools. Min SDK 24; WebView modern diperlukan untuk fitur browser/CSS/WebCrypto.

```sh
npm ci
npm run android:sync
npm run android:open
# atau
npm run android:apk
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`. APK debug untuk trial, bukan rilis Play Store/signing milik pemilik. APK memakai codebase web yang sama, database SQLite privat, dan plugin native lokal. [Android dan checklist Back](docs/ANDROID.md).

## Status verifikasi dan batas penting

Rincian bukti: [TESTING](docs/TESTING.md), [ledger kemampuan](docs/IMPLEMENTATION_STATUS.md), [roadmap](docs/DEVELOPMENT_ROADMAP.md).

- TypeScript/build, tes unit/integrasi/RTL, 10 alur Playwright, 3 tes skrip, audit dependency: dijalankan; hasil akhir di `docs/TESTING.md`.
- Build APK debug dan APK instrumentation berhasil; 2 tes Java host berjalan. **Tes SQLite/Keystore di perangkat belum dijalankan hingga selesai.** Emulator tanpa hardware acceleration tidak selesai boot; ini bukan hasil lulus native.
- **`run.bat` belum dijalankan pada Windows asli di lingkungan pembangunan Linux.** Core launcher dicek di Linux; uji Windows/Chrome, path spasi, CMD dan penghentian perlu dilakukan pada laptopmu.
- Model kualitas/agensi tidak dapat dijamin oleh prompt/heuristik. Tinjauan lokal menandai risiko, tidak diam-diam menulis ulang respons. Kendali pemain harus diaudit melalui tes naratif provider asli.
- Tidak ada embedding retrieval, cache prompt eksplisit, kompresi AI otomatis, background Android service, OAuth, cloud/community server, encrypted backup export, atau publikasi GitHub. Hal yang belum selesai tetap dicatat, bukan tombol palsu.

## Struktur

`src/app` shell/bootstrap; `types` schema Zod; `database` adapters/repository; `ai` providers/context/orchestrator/features; `memory`, `lore`, `world`, `characters`, `sessions`; `features` screens; `themes`; `core/security`; `import-export`; `android` plugins; `scripts`; `tests`; `docs`.

## GitHub, lisensi, kontribusi

Belum ada repository remote/push yang dilakukan. Ikuti [panduan GitHub](docs/GITHUB.md) **setelah trial lokal dan pemeriksaan secrets**. Lisensi proyek menunggu keputusan pemilik; lihat `LICENSE` (placeholder keputusan, bukan pemberian hak). Dependency tetap memakai lisensi masing-masing; Inter disertakan dengan OFL. [Kontribusi](CONTRIBUTING.md), [perubahan](CHANGELOG.md), [atribusi](THIRD_PARTY_NOTICES.md).
