# Semua API dalam satu kolom — alpha.2

## Tepat seperti format yang diminta

**13 stage × 3 provider = 39 kunci. Tidak ada kunci Cortex terpisah.** Buka **Pengaturan → Provider AI**, tempel satu JSON ke **JSON seluruh API**, lalu klik **Simpan semua API**. Model dibaca dari `models`; setiap kunci disimpan menurut nomor stage dan provider. Tidak perlu mengisi 39 form satu per satu.

Template lengkap tanpa kunci ada di [API_KEYS_TEMPLATE.json](API_KEYS_TEMPLATE.json). Kolom aplikasi langsung menampilkan template kosong T1–T13. Contoh singkat satu stage:

```json
{
  "architecture": "1(1:1:1)",
  "models": {
    "gemini": "gemini-3.5-flash-lite",
    "openrouter": "openrouter/free",
    "groq": "openai/gpt-oss-20b"
  },
  "neuron_stages": [{ "stage": 1, "gemini": "", "openrouter": "", "groq": "" }]
}
```

Isi string kosong dengan kunci **hanya di perangkat/aplikasi milikmu**, bukan di repository atau chat. UI menampilkan jumlah stage dan kunci per provider, bukan menampilkan ulang kunci yang sudah tersimpan. Isi kolom dihapus setelah berhasil disimpan. Tombol sembunyikan hanya menyamarkan tampilan, bukan enkripsi; vault tetap diperlukan untuk penyimpanan persisten browser.

## Menambah T14, T15, dan seterusnya

Tambahkan objek `stage: 14`, `stage: 15`, dst. pada `neuron_stages`. Tidak ada pembatasan arsitektur ke 13. Jumlah aktual dibaca dari array; `architecture` hanya label opsional (`"auto"` juga diterima), sehingga angka label yang tertinggal tidak menolak stage baru.

Kamu juga bisa menempel JSON yang **hanya berisi stage baru**. Stage/kunci lain tetap utuh. Contoh T14 saja:

```json
{
  "neuron_stages": [{ "stage": 14, "gemini": "", "openrouter": "", "groq": "" }]
}
```

`models` boleh dihilangkan agar konfigurasi model lama dipertahankan. Nilai kunci kosong atau provider yang tidak dicantumkan **tidak menghapus** kunci lama. Minimal satu kunci harus terisi untuk menyimpan. Untuk menghapus, gunakan pengaturan satu kunci di bagian lanjutan; jangan menganggap string kosong sebagai perintah penghapusan.

Nomor stage harus bilangan bulat positif dan unik. Untuk mencegah UI/penyimpanan dibanjiri data, satu impor dibatasi 1 MiB/1.000 stage, nomor stage maksimal 1.000.000, dan satu kunci maksimal 4.096 karakter. Ini batas keselamatan, bukan jumlah stage tetap 13. Kunci ganda diberi peringatan: memakai token yang sama di banyak stage tidak menciptakan kuota baru.

Properti `cortex` ditolak dengan pesan yang meminta pengguna menghapusnya. **Layar Cortex tetap ada sebagai monitor**, tetapi bukan kelompok tiga key tambahan.

## Kunci benar-benar digunakan

Kunci disimpan dalam scope privat `stage.N:provider`. Node/kartu memakai label **T14 · Gemini**, misalnya; nomor T adalah **stage**, bukan nama provider. ID node lama dipertahankan internal agar data versi alpha.1 tetap kompatibel.

Impor mengaktifkan stage yang diisi, dengan tugas provider utama dan prioritas yang sama:

- Gemini: narasi.
- OpenRouter: memori panjang.
- Groq: memori pendek/analisis.

Pada setiap tugas, executor memilih satu stage aktif berkunci dari prioritas tertinggi; stage setara dipakai bergiliran antarpermintaan dalam sesi. **Ini bukan pipeline 39 request per pesan.** Retry/fallback model tetap memakai key stage terpilih; error 429 tidak memicu perburuan key lain untuk melewati batas provider. Concurrency dan cadence tetap berlaku. Patuhi kuota serta ketentuan provider.

Request log, Token Monitor, dan CSV merekam nomor stage yang dipakai tanpa key. Uji koneksi di bagian lanjutan memilih satu stage eksplisit dan dapat memakai kuota. Simpan JSON hanya operasi lokal, tidak otomatis menguji semua API.

## Penyimpanan dan privasi

- Browser: default hanya memori. Aktifkan **vault terenkripsi** dengan password ≥12 karakter agar bertahan setelah reload, lalu buka vault saat masuk lagi.
- Android: setiap nilai dienkripsi dengan AES-GCM/Android Keystore. Batch divalidasi/dienkripsi sebelum satu commit preferences.
- JSON input tidak masuk localStorage sebagai teks, draft journal, log, IndexedDB/SQLite cerita, backup biasa, source, atau GitHub.
- Model dan metadata node boleh masuk database; nilai key hanya masuk vault.
- Impor gagal validasi tidak menyentuh key/config. Commit config gagal mencoba rollback batch key. Native vault dan database bukan satu transaksi lintas media saat power loss; ini bukan jaminan distributed transaction.
- Key legacy global alpha.1 tetap berlaku untuk T1. Override sesi yang sudah ada tetap didahulukan. Stage lain tidak diam-diam memakai key T1 saat kosong.

Encrypted vault browser tidak melindungi dari XSS/perangkat disusupi. Keystore Android tidak menjamin hardware backing pada setiap perangkat. Simpan file JSON berisi key di lokasi privat dan **jangan upload ke GitHub**.

## Bukti

Tes tambahan memeriksa 39 key, T14/T15, format invalid/duplikat, zero network saat impor, backup tanpa key, round-trip vault terenkripsi, kegagalan commit/rollback, pemakaian key stage oleh executor dan retry pada stage yang sama. Alur browser memeriksa satu kolom, 39→45 key, reload vault, serta monitor 15 stage. Hasil akhir ada di [TESTING](TESTING.md). Tes provider menggunakan fixture; belum ada autentikasi API live atau runtime perangkat Android yang diklaim.
