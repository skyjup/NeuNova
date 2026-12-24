# Windows desktop trial

## Prasyarat

- Windows 10/11, Node.js **22.22.2 atau lebih baru**, npm, dan Google Chrome.
- Ekstrak source ke folder yang dapat ditulis, misalnya `C:\Projects\NeuNova`. Jangan menjalankan langsung dari ZIP.
- Internet diperlukan saat instalasi dependensi dan saat memakai API AI. Data cerita tetap disimpan di browser, bukan di folder source.

## Menjalankan

Klik dua kali **`run.bat`**. Launcher memeriksa Node/npm, memasang dependensi dari lockfile jika diperlukan, lalu menunggu HTTP health check dan transform modul sebelum membuka Chrome.

Alamat standar: **`http://localhost:5173`**. Biarkan terminal terbuka. Tekan **Ctrl+C** untuk berhenti; data cerita tidak dihapus. Menjalankan launcher kedua memakai server proyek yang sama. Port milik aplikasi atau salinan proyek lain ditolak, bukan dihentikan paksa.

Chrome dicari melalui `CHROME_PATH`, Program Files, Program Files (x86), dan Local App Data. Jika tidak ditemukan, server tetap berjalan dan terminal menampilkan URL. Lokasi khusus dapat ditentukan sebelum menjalankan launcher:

```bat
set "CHROME_PATH=C:\Path Dengan Spasi\chrome.exe"
run.bat
```

Launcher memakai loopback `127.0.0.1`. `npm run dev` adalah perintah development terpisah yang bind ke `0.0.0.0`; jangan paparkan server development ke internet.

## Skrip pendamping

| Skrip            | Tindakan                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| `install.bat`    | `npm ci` sesuai `package-lock.json`                                                                        |
| `build.bat`      | Typecheck, build web, sinkronisasi aset Capacitor; bukan build APK                                         |
| `test.bat`       | Typecheck, unit/integrasi, dan tes helper                                                                  |
| `test.bat --e2e` | Ditambah Playwright; perlu `npx playwright install chromium` dahulu                                        |
| `clean.bat`      | Menghapus artefak build/tes yang ada dalam whitelist; tidak menghapus source, dependensi, key, atau cerita |

Log: `.runtime/server.log`. Marker dependensi: `.runtime/dependencies.sha256`. Lock launcher: `.runtime/launcher-PORT.lock`. Jika proses mati paksa, pastikan tidak ada proses NeuNova aktif sebelum menghapus **hanya lock yang sudah usang**. `clean.bat` sengaja tidak menghapus lock tersebut.

## Penyimpanan dan pemulihan

Data browser terikat origin. `localhost`, `127.0.0.1`, port berbeda, mode Incognito, profil Chrome berbeda, dan APK mempunyai penyimpanan berbeda. Ekspor cadangan sebelum berpindah. Jangan menghapus site data untuk memperbaiki error sebelum menyelamatkan cerita.

Jika port 5173 memang tidak dapat dipakai:

```bat
set NEUNOVA_PORT=5180
run.bat
```

Perubahan port **tidak memindahkan data lama**. Membuka `index.html` dengan klik dua kali juga tidak setara dengan menjalankan aplikasi melalui HTTP.

## Checklist Windows yang masih harus dijalankan

1. Instalasi pertama di folder berspasi, startup ulang, dan pembukaan Chrome setelah siap.
2. Buat cerita, edit lore, ketik draf, reload, hentikan server, lalu buka lagi.
3. Jalankan launcher kedua; pastikan tidak ada server duplikat atau fallback port diam-diam.
4. Uji port terpakai, Node/npm tidak tersedia, instalasi offline, izin folder ditolak, Chrome hilang, dan `CHROME_PATH` khusus.
5. Uji kelima batch script, exit code, Ctrl+C, dan terminal yang tetap memperlihatkan error.

**Lingkungan pembangunan adalah Linux. Batch script belum dieksekusi pada Windows CMD/Chrome asli.** Hasil tes helper lintas platform dan pengujian launcher Linux dicatat terpisah di [TESTING](TESTING.md); itu bukan bukti lulus Windows.
