# NeuNova alpha.2 — satu kolom untuk seluruh API

## Yang berubah

**Pengaturan → Provider AI → JSON seluruh API → Simpan semua API.** Tempel semua kunci sekaligus, tidak perlu mengisi satu per satu.

- Default **T1–T13 × Gemini/OpenRouter/Groq = 39 kunci**.
- **Tanpa properti/kunci `cortex`**. Layar Cortex tetap monitor, bukan tiga API tambahan.
- Tambahkan `stage: 14`, `stage: 15`, dan seterusnya pada `neuron_stages` kapan saja. Tidak dikunci ke 13.
- Template kosong tersedia langsung di kolom aplikasi dan pada `API_KEYS_TEMPLATE.json`.
- Key yang kosong atau tidak disebut tidak menghapus key lama; impor tambahan T14/T15 tidak perlu mengulang seluruh 39 key.
- Setelah simpan berhasil, kolom dikosongkan. Import tidak melakukan request API atau menguji key otomatis.
- Pengaturan model/tes satu stage tersedia di bagian lanjutan; input satu per satu hanya opsi, bukan kewajiban.

## Menjalankan pembaruan Windows

1. Ekspor backup cerita dari versi lama terlebih dahulu.
2. Hentikan terminal/server lama dengan Ctrl+C.
3. Ekstrak `NeuNova-0.1.0-alpha.2-source.zip` ke folder baru yang dapat ditulis.
4. Buka folder `NeuNova`, jalankan **`run.bat`**, tunggu sampai siap. Perlu Node.js 22.22.2+ dan Chrome; instalasi awal memerlukan internet.
5. Gunakan **alamat dan profil Chrome yang sama**, default `http://localhost:5173`, agar database cerita lama tetap terlihat. Folder source boleh berbeda; origin/profil browser yang menentukan lokasi data.

Jangan menjalankan dua salinan server bersamaan. Jangan menghapus site data untuk mengatasi masalah sebelum mencadangkan cerita.

## Memasukkan semua key

1. Buka **Pengaturan → Provider AI**.
2. Tempel JSON berisi `models` dan `neuron_stages`. Template lengkap 13 stage tersedia.
3. Periksa ringkasan, misalnya **13 stage · 39/39 kunci terisi**.
4. Klik **Simpan semua API**.
5. Di browser, aktifkan **vault terenkripsi** dengan password ≥12 karakter agar key bertahan setelah reload. Setelah masuk lagi, buka vault dengan password itu.
6. Aktifkan izin provider ketika siap menggunakan AI. Di bagian lanjutan, pilih stage untuk tes model nyata bila diperlukan; tes dapat memakai kuota.

Key hanya disimpan pada vault per stage/provider, bukan backup cerita atau source. Jangan kirim key ke chat/GitHub, dan jangan menyimpan file JSON berisi key dalam folder repository. Password vault tidak bisa dipulihkan jika lupa.

## Pemakaian stage

Tugas memakai satu stage aktif berkunci dengan prioritas tertinggi; stage setara dipakai bergiliran antarpermintaan. Gemini tetap menulis narasi, OpenRouter merawat memori panjang, Groq menganalisis/mengelola memori pendek. Tidak ada 39 request setiap pesan. Retry tetap memakai key stage yang sama, bukan mencari key lain untuk melampaui batas provider. Ikuti kuota dan ketentuan akun.

## File

- `NeuNova-0.1.0-alpha.2-source.zip` — source lengkap, Windows scripts, Android project, tes, dan dokumentasi.
- `NeuNova-0.1.0-alpha.2-debug.apk` — Android debug, version code 2. Bukan rilis produksi.
- `API_KEYS_TEMPLATE.json` — template kosong, **tidak mengandung key**.
- `SHA256SUMS.txt` — checksum ketiga artefak.

APK memakai app ID yang sama. Cadangkan data sebelum update; jika pemasangan ditolak, jangan uninstall versi lama sembarangan karena data lokal dapat hilang. Minimum Android API 24 dengan WebView modern diperlukan.

## Verifikasi dan batas

**88/88** tes unit/integrasi/UI, **10/10** alur browser, **3/3** tes helper, dan **2/2** Java host lulus. Build web/APK, kompilasi tiga tes instrumentation, verifikasi signature debug, dan perbandingan aset APK berhasil. Audit npm menemukan nol advisory saat diperiksa.

Provider live terautentikasi, Windows CMD/Chrome asli, dan runtime Android (Keystore/SQLite/Back/keyboard) **belum terverifikasi**. Tes browser memasukkan key fixture, bukan akun asli. Rincian ada di `NeuNova/docs/TESTING.md` dan `NeuNova/docs/BULK_API_KEYS.md` dalam ZIP.

**GitHub belum dipublikasikan.** Setelah kamu selesai mengecek dan menyetujui, langkah selanjutnya adalah keputusan repository/lisensi dan upload dengan pemeriksaan secrets. Key API tidak ikut dipublikasikan.
