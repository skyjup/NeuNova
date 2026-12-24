# Changelog

## 0.1.0-alpha.2 — 2026-12-23

- **Satu kolom JSON + Simpan semua API** untuk semua key sekaligus. Default T1–T13 (39 key), tanpa key Cortex terpisah.
- Stage dinamis, termasuk T14/T15/dst; template generator, validasi duplikat/format/batas, ringkasan per provider, merge aman tanpa menghapus nilai kosong.
- Vault bulk per stage/provider, browser encrypted snapshot dan batch commit Keystore Android. Input dibersihkan setelah simpan dan tidak ikut backup/source.
- Executor memakai key stage yang dipilih; giliran antarstage setara; retry tidak berpindah credential. Stage dicatat pada usage/log/CSV.
- Cortex memakai hitungan dinamis dan label T{stage} · provider; pengaturan per-provider menjadi opsi lanjutan agar tidak harus mengisi satu per satu.
- Tes bulk import/vault/rollback, routing stage, dan browser 39→45 key. Runtime native/provider live tetap belum diverifikasi.

## 0.1.0-alpha.1 — 2026-12-23

### Added

- Aplikasi React/TypeScript/Vite local-first dengan desain responsif, ilustrasi/font lokal, dan enam tema persisten.
- Repository terisolasi per sesi; IndexedDB v2 dan SQLite v2; validasi schema; duplikasi, paket impor/ekspor, checkpoint, profil, dan draf independen.
- Adapter Fetch/SSE, 39 logical slot, routing selektif, abort/retry/fallback, concurrency gate, antrean maintenance persisten, usage dan log nyata.
- Memori terstruktur berversi, lore hingga 54.000 karakter, proteksi dan pemulihan perubahan, preview konteks dan aturan agensi pemain.
- NPC/dunia: jadwal, emosi/trait, relasi berbukti, konsekuensi tertunda; lima modul hybrid tambahan.
- Editor, koleksi, Cortex, Token Monitor, dan virtualisasi pesan tinggi variabel.
- Password vault browser; plugin Android SQLite/Keystore/SAF dan penanganan Back; APK debug untuk trial.
- Lima batch script Windows, launcher dengan pemeriksaan readiness, panduan GitHub/CI, dan tes unit/integrasi/UI/browser/Java.

### Fixed during verification

- Isolasi profil, ID/referensi paket, remapping item nested, consent restore, dan sinkronisasi pengetahuan karakter.
- Pemilihan/autosave lore baru, penyimpanan draf saat streaming, serta kegagalan maintenance yang memengaruhi status narasi.
- Virtualizer untuk riwayat panjang dan pembuka pendek; konflik CSS smooth scroll; font yang semula bukan variable font asli.
- Menu sesi tertutup stacking context, akses label key API, perubahan ukuran font, dan status vault pada chat.
- Serialisasi vault dan pembatalan unlock usang; SSE abort, response bounds, klasifikasi error, serta label usage parsial.
- Penyelarasan Kotlin stdlib untuk APK instrumentation, penonaktifan log bridge, dan UPDATE SQLite tanpa cascade dari REPLACE.

### Not yet verified/released

Windows CMD/Chrome asli; provider live terautentikasi; runtime instrumentation Android, keyboard/gestur/predictive Back; database besar dan performa perangkat; audit aksesibilitas penuh. Belum ada publikasi GitHub, release yang ditandatangani pemilik, atau keputusan lisensi. Lihat `docs/TESTING.md` dan roadmap untuk batas bukti.
