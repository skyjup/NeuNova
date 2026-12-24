# Android: build dan verifikasi perangkat

## Implementasi

- Capacitor 8.7.2, Java 21, Gradle 8.14.3, Android Gradle Plugin 8.13.0.
- Compile/target SDK 36, minimum SDK 24. **Android System WebView modern diperlukan** untuk ES2022, Fetch streams, WebCrypto, dan CSS modern; minimum OS tidak menjamin WebView lama kompatibel.
- App ID `app.neunova.mobile`, nama NeuNova, versi `0.1.0-alpha.2` / code 2. Ikon dan splash lokal.
- `NeuNovaDatabasePlugin`: SQLiteOpenHelper v2, WAL, foreign key sesi, whitelist tabel, transaksi, dan worker serial. Schema TypeScript tetap memvalidasi baca/tulis.
- `NeuNovaVaultPlugin`: bulk key per stage/provider, satu commit per batch setelah validasi/enkripsi, daftar scope tanpa key; AES-GCM dengan key non-exportable di Android Keystore; ciphertext di private preferences dan scope sebagai AAD. Hardware backing bergantung perangkat.
- `NeuNovaFilesPlugin`: Storage Access Framework (`ACTION_CREATE_DOCUMENT`) untuk JSON/CSV. Pengguna memilih tujuan; tidak memerlukan izin akses semua file.
- `allowBackup=false`, cleartext network dinonaktifkan, logging bridge Capacitor dimatikan. SQLite cerita bersifat privat tetapi **bukan SQLCipher**.
- Aset web dibundel, bukan mengakses Vite di laptop. Tidak ada background service atau panggilan AI terus-menerus saat idle.

## Build

```sh
npm ci
npm run android:sync
npm run android:open
# Android Studio: SDK 36, Build Tools 36, JDK 21; Sync lalu Run
npm run android:apk
```

Atau sesudah sinkronisasi, dari folder `android`:

```bat
gradlew.bat :app:assembleDebug :app:testDebugUnitTest :app:assembleDebugAndroidTest
```

Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
APK tes: `android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk`.

APK debug ditandatangani oleh tooling Android untuk pengujian, **bukan kunci rilis pemilik**. Keystore tidak dimasukkan ke source. Rilis produksi membutuhkan review lisensi, signing config aman, privacy/Play policy, shrinking, dan uji perangkat. Kotlin BOM menyelaraskan dependensi instrumentation agar tidak terjadi kelas stdlib ganda.

## Pengujian yang tersedia

`SchemaGuardTest` adalah dua tes Java host untuk tabel kritis/unik dan penolakan identifier SQL tidak sah. `StorageInstrumentedTest` menguji isolasi sesi, UPDATE induk tanpa cascade tak sengaja, rollback orphan, cascade delete, serta round-trip dan penghapusan scope Keystore.

**Build APK dan kompilasi APK tes bukan hasil lulus instrumentation.** Emulator software API 30 tanpa KVM gagal menyelesaikan boot dan dihentikan karena penggunaan sumber daya tinggi. Belum ada hasil runtime SQLite/Keystore pada perangkat. Hasil build terbaru ada di [TESTING](TESTING.md).

Pada perangkat/emulator yang siap:

```bat
adb devices
cd android
gradlew.bat :app:connectedDebugAndroidTest
```

## Back, keyboard, dan lifecycle

Urutan penanganan: keyboard → dialog teratas → dropdown/menu → drawer navigasi → riwayat rute/home → keluar hanya dari home. Listener pause memflush draf; crash journal kecil menutup celah debounce. App plugin memakai mekanisme Back AndroidX; manifest mengaktifkan callback platform yang didukung. Animasi predictive Back khusus belum dibuat.

| Kasus manual                          | Hasil yang diharapkan                       | Status                             |
| ------------------------------------- | ------------------------------------------- | ---------------------------------- |
| Cold start offline                    | UI bundled dan bootstrap SQLite terbuka     | Belum diuji di perangkat           |
| Create/reopen/clone/delete            | Scope terisolasi; sumber clone tetap utuh   | Belum diuji di perangkat           |
| Simpan/restart/hapus key              | Ciphertext bertahan; override sesi benar    | Belum diuji di perangkat           |
| Back saat keyboard terbuka            | Hanya keyboard tertutup; draf utuh          | Belum diuji di perangkat           |
| Back pada dialog bertumpuk            | Hanya dialog teratas tertutup               | Escape browser diuji; native belum |
| Back pada drawer/dropdown             | Overlay ditutup sebelum navigasi            | Belum diuji di perangkat           |
| Back dari chat/settings/home          | Tidak menghapus data atau membuat loop rute | Belum diuji di perangkat           |
| Gestur kiri/kanan dan predictive Back | Prioritas di atas tetap benar               | Belum diuji di perangkat           |
| Rotasi/IME/insets/multiwindow         | Composer terlihat dan safe area benar       | Belum diuji di perangkat           |
| Pause/resume/process kill             | Draf terbaru dapat dipulihkan               | Belum diuji di perangkat           |
| Ekspor/impor dibatalkan               | Tidak mencatat sukses palsu                 | Belum diuji di perangkat           |
| Perangkat 1–3 GB, 10.000 pesan        | Ukur memori dan latensi, bukan perkiraan    | Belum dibenchmark                  |

Jika bridge database gagal, aplikasi menampilkan error, bukan diam-diam pindah ke IndexedDB dan membingungkan lokasi data. Gunakan ekspor/impor untuk transfer desktop ↔ Android; tidak ada sinkronisasi cloud otomatis.
