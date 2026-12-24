# Publikasi GitHub setelah trial lokal

Belum ada remote repository, autentikasi Git, commit, atau push yang dilakukan. Panduan ini dijalankan pemilik **setelah pengujian lokal**. `OWNER/REPOSITORY` di bawah adalah placeholder.

## Sebelum commit

1. Putuskan lisensi proyek. File `LICENSE` sekarang hanya mencatat keputusan yang tertunda, bukan pemberian lisensi open-source.
2. Pindahkan ekspor pribadi keluar folder source. Jangan sertakan `.env`, database, vault, key API, keystore/signing key, `.runtime`, `android/local.properties`, atau screenshot privat.
3. Jalankan typecheck, unit/integrasi, tes helper, Playwright, dan build. Uji perangkat dan provider asli diperlukan sebelum menyebutnya rilis produksi.
4. Buat repository kosong melalui GitHub. Repository private disarankan selama review lisensi dan keamanan.

```sh
git init
git add .
git status --short
git diff --cached --stat
git diff --cached
# Jalankan secret scanner tepercaya; periksa juga screenshot dan file biner.
# Hanya lanjutkan setelah staging bersih dan lisensi ditentukan.
git commit -m "feat: NeuNova local-first desktop alpha"
git branch -M main
git remote add origin https://github.com/OWNER/REPOSITORY.git
git remote -v
git push -u origin main
```

`.gitignore` mencakup dependensi, output build/native generated assets, log, backup, APK, dan signing key. Tetap periksa staging: ignore rule bukan pengganti secret scanning. Jangan commit ZIP distribusi atau file pribadi dengan nama yang belum tercakup ignore rule.

Gunakan Git Credential Manager, SSH, atau token dengan scope yang sesuai. Jangan menulis token dalam remote URL, source, atau terminal history. Jika remote sudah ada, verifikasi dahulu sebelum `git remote set-url`; jangan memakai force push untuk mengatasi konflik tanpa memahami akibatnya.

## Cabang dan versi

`main` untuk perubahan yang sudah diuji; `develop` untuk integrasi; `feature/<nama>` melalui pull request. Versi alpha memakai SemVer prerelease. Setelah acceptance, tag dapat dibuat:

```sh
git tag -a v0.1.0-alpha.1 -m "Desktop trial"
git push origin v0.1.0-alpha.1
```

Tag bukan APK release dan tidak otomatis menyatakan produk siap produksi.

## CI

`.github/workflows/verify.yml` menjalankan typecheck, unit/integrasi, tes helper, build, dan Playwright. Build Android dipicu manual melalui `workflow_dispatch`. Tes memakai fixture; tidak membutuhkan key provider atau signing produksi. **Workflow telah ditulis tetapi belum pernah dijalankan di GitHub.** Pemilik perlu memeriksa hasil workflow sesudah push.

## Khusus JSON key API

`docs/API_KEYS_TEMPLATE.json` hanya template kosong dan boleh masuk source. **File yang sudah diisi key tidak boleh di-commit**, apa pun namanya; pola `.gitignore` bukan secret scanner. Update alpha.2 menyimpan key lewat vault aplikasi, bukan file konfigurasi proyek. Publikasi tetap menunggu pemilik selesai trial dan memberi persetujuan.
