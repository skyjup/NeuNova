# Kontribusi NeuNova

Status alpha. Lisensi proyek belum ditetapkan pemilik; tinjau `LICENSE` dan jangan mengasumsikan hak redistribusi hanya karena source tersedia.

## Development

Gunakan Node.js 22.22.2+, `npm ci`, lalu `npm run dev`. Android membutuhkan JDK 21/SDK 36. Sebelum pull request:

```sh
npm run format
npm run typecheck
npm test
npm run test:scripts
npx playwright install chromium
npm run test:e2e
npm run build
```

Gunakan data uji, bukan cerita atau key pribadi. Fixture provider harus berada di `tests/` dan diberi label; respons fixture tidak boleh menjadi fallback aplikasi produksi.

## Aturan implementasi

- Jangan mengambil keputusan, pikiran, dialog, atau tindakan pemain. Pesan `-` bukan izin untuk bertindak sebagai pemain.
- Data milik sesi harus memiliki scope. Entitas baru membutuhkan schema, migrasi/index bila relevan, dan tes isolasi.
- Validasi input eksternal/provider/import. Jangan mengeksekusi HTML, script, atau SQL dari konten naratif.
- Lindungi async effect dari hasil usang; gunakan abort dan transaksi/lock untuk read-modify-write.
- Key tidak masuk source, log, cadangan biasa, atau screenshot. Jangan menyamakan browser vault dengan Android Keystore.
- Jangan membuat tombol dekoratif tanpa perilaku, statistik palsu, atau klaim model/biaya yang belum diketahui.
- Perubahan memori harus bisa ditinjau dan dipulihkan. Ketidakpastian serta sumber harus dipertahankan; aturan konteks wajib tidak boleh dibuang diam-diam.
- Modul baru memerlukan tujuan, UI, schema, service, tes, biaya, dan dokumentasi kegagalan yang jelas.

## Pull request dan bug report

PR menjelaskan masalah, perubahan, file utama, tes yang benar-benar dijalankan beserta hasilnya, keterbatasan, serta dampak migrasi/keamanan. Sertakan screenshot tanpa key bila UI berubah. Jangan commit dependensi, build, database, log, cadangan privat, atau keystore.

Laporan bug: versi app/OS/Chrome/WebView, langkah reproduksi, hasil yang diharapkan dan aktual, serta error yang sudah disensor. Untuk Android tambahkan mode Back, keyboard/IME, dan API level. Jangan mengirim key atau transkrip pribadi yang tidak diperlukan.
