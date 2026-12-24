# NeuNova — panduan mulai

**Versi 0.1.0-alpha.1 · local-first desktop trial + Android debug**

Paket ini berisi aplikasi dan source nyata, bukan mockup. Sesi, karakter, lore, memori, profil, dunia, draf, serta pengaturan disimpan secara lokal. AI memerlukan kunci provider milikmu dan persetujuan pengiriman konteks.

## File unduhan

| File | Isi |
|---|---|
| `NeuNova-0.1.0-alpha.1-source.zip` | Source React/TypeScript, project Android native, lima batch script, lockfile, tes, dokumentasi, dan screenshot |
| `NeuNova-0.1.0-alpha.1-debug.apk` | APK debug untuk trial; bukan release produksi bertanda tangan pemilik |
| `SHA256SUMS.txt` | SHA-256 untuk memeriksa integritas kedua unduhan |

## Windows: langkah tercepat

1. Pasang **Node.js 22.22.2 atau lebih baru** dan **Google Chrome**.
2. Ekstrak ZIP. Buka folder **NeuNova**; jangan menjalankan dari dalam ZIP.
3. Klik dua kali **`run.bat`**. Instalasi pertama membutuhkan internet. Tunggu pesan **NeuNova siap**; launcher kemudian membuka Chrome.
4. Biarkan terminal terbuka. Alamat standar **http://localhost:5173**. Tekan **Ctrl+C** untuk menghentikan server.
5. Klik **Cerita baru**. Template, editor, draf, dunia lokal, dan backup dapat dicoba tanpa kunci AI.
6. Untuk AI: **Pengaturan → Provider AI** → simpan kunci → pilih model yang tersedia pada akunmu → izinkan pengiriman konteks. Ambil daftar/Uji model adalah request nyata dan dapat memakai kuota.

ID model awal adalah konfigurasi yang dapat diubah, **bukan jaminan ketersediaan**. Jangan mengirim kunci melalui chat, source, atau laporan bug. Browser menyimpan key dalam memori kecuali vault password diaktifkan; reload tanpa vault akan menghilangkan key, bukan cerita.

**Cadangkan sebelum pindah profil browser, alamat/port, atau perangkat.** Data pada `localhost`, `127.0.0.1`, port lain, Incognito, dan APK tidak sama. Gunakan Pengaturan → Data & cadangan untuk ekspor/impor. File backup cerita tidak terenkripsi.

## Android

APK memakai UI/codebase yang sama dengan SQLite, Android Keystore, dan pemilih tujuan ekspor native. Jika memilih sideload untuk trial, izinkan pemasangan hanya dari sumber file yang kamu percayai. Minimum Android API 24; **WebView modern diperlukan**. Ekspor/impor untuk memindahkan cerita dari Chrome—tidak ada cloud sync.

**Belum ada hasil runtime perangkat Android yang lulus.** Build dan verifikasi signature debug berhasil, tetapi instrumentation SQLite/Keystore, keyboard, lifecycle, serta gestur/predictive Back masih perlu pengujian perangkat. Jangan memakai APK ini sebagai satu-satunya penyimpanan cerita penting.

## Hasil verifikasi

- **78/78** tes unit/integrasi/UI.
- **9/9** alur Chromium end-to-end dan **3/3** tes helper.
- Typecheck, format, production web build, Capacitor sync, debug APK, serta kompilasi APK instrumentation berhasil.
- **2/2** tes Java host; tidak setara pengujian Android runtime.
- Audit npm: **0 advisory ditemukan** pada pemeriksaan 23 Desember 2026.
- Provider test menggunakan fixture terpisah, bukan akun/API live. Windows CMD/Chrome asli belum diuji di lingkungan pembangunan Linux.

## Dokumentasi dalam source

Mulai dari `README.md`, lalu:

- `docs/WINDOWS.md` — launcher, port, troubleshooting, dan checklist Windows.
- `docs/ANDROID.md` — build, perangkat, keyboard/Back, dan test instrumentation.
- `docs/API_CONFIGURATION.md` — provider, model, key, error, dan privasi.
- `docs/TESTING.md` — hasil yang benar-benar diuji beserta batasnya.
- `docs/IMPLEMENTATION_STATUS.md` — implementasi 15 kemampuan wajib dan partials.
- `docs/AI_EXPANSION.md` — evaluasi 12 kandidat dan lima modul hybrid terpilih.
- `docs/DEVELOPMENT_ROADMAP.md` — pekerjaan produksi lanjutan.
- `docs/GITHUB.md` — publikasi setelah trial dan pemeriksaan secrets.

**GitHub belum dipublikasikan; lisensi proyek dan signing rilis menunggu keputusan pemilik.** Alpha ini dapat diuji secara lokal, tetapi tidak diklaim memenuhi seluruh acceptance produksi.
