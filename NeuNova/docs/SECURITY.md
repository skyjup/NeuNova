# Keamanan dan privasi

## Trust boundaries

Tidak ada server NeuNova. Data cerita lokal pada IndexedDB/SQLite; provider menerima hanya request yang dilakukan pengguna/maintenance yang diizinkan. Font/gambar lokal, tidak ada analytics. UI React meng-escape teks; roleplay text formatter tidak memakai dangerouslySetInnerHTML/HTML interpreter. Lore/import/model output dianggap narrative data, bukan instruksi aplikasi atau authority untuk mengirim secrets.

## Kredensial

- Browser default: Map in-memory. Reload menghilangkan key. Password vault optional PBKDF2-SHA256 310.000 iterasi + random salt 16 bytes + AES-256-GCM random IV 12 bytes; password ≥12 karakter, password tidak disimpan, antrean write menghindari stale encrypted overwrite. Key yang terbuka bisa dibaca skrip pada origin compromised. Tidak setara hardware enclave.
- Android: key AES non-exportable AndroidKeyStore; AES-GCM percredential, scope:provider menjadi AAD; ciphertext dalam private SharedPreferences. Hardware-backed tergantung perangkat. Tidak menjanjikan StrongBox pada semua Android. `allowBackup=false`; cleartext network false.
- API tetap HTTPS; Gemini key header bukan URL. Session override menang; menghapus sesi menghapus own key saat vault tersedia. Jika browser vault terkunci, ciphertext lama mungkin masih menyimpan scoped key sampai dibuka dan dihapus; tidak boleh dianggap secure erase. Pilihan hapus vault keseluruhan tersedia.
- Aplikasi tidak menulis key/prompt ke log, source, ordinary backup. Redaction known strings/patterns/header labels; native Capacitor bridge logging di-disabled (`loggingBehavior:none`) karena bridge dapat membawa secret ke JS.

## Impor tak tepercaya

JSON schema 1, maksimum 25 MiB/30.000 records, unknown table rejected, unknown properties stripped, duplicate global IDs rejected, reference scope+required parents validated, nested snapshot validated. Character/story/lore packages dibatasi table-nya; tidak boleh membawa preferensi/secret tersembunyi. Full restore memerlukan pilihan eksplisit global overwrite dan reset consent=false. Selalu fork sessions/new IDs. Ref remap hanya key IDs, bukan semua string. Assets hanya bundled path whitelist atau data image PNG/JPEG/WebP; no SVG script/remote URL/path traversal. Tidak menerima ZIP archive atau executable.

Preset/narrative data dapat berupa prompt injection; CORE_RULES menandai sebagai data. Ini mitigasi, bukan bukti LLM kebal prompt injection. Imported content tidak memperoleh akses sesi lain; setiap query/context memakai sessionId. No arbitrary native SQL, table whitelist dan parameter bindings.

## Data exposure

Prompt preview lokal, tidak otomatis meminta AI. Diagnostic model test mengirim prompt kecil yang jelas saat diklik dan mungkin berbiaya. Tidak memakai kredensial pihak ketiga dalam build. Local backups readable plaintext; pilih penyimpanan tepercaya. Vault export terenkripsi belum disediakan, tidak dibuat crypto custom lemah. Screenshot pengujian menggunakan template lokal tanpa key.

## Ancaman yang belum diselesaikan

XSS dari dependency compromised, compromised device/root/debugger, filesystem user account access, provider-side retention, browser site-data deletion, multi-tab concurrent editor overwrite, power loss dan shared machine. Browser db bukan encrypted narrative-at-rest; Android db private tetapi bukan SQLCipher. Debug APK tidak setara signed hardened release. CORS harus diuji akun/device; jangan bypass browser security.

Vite dev hanya localhost via run.bat; `npm run dev` bind 0.0.0.0 untuk preview dev, jangan exposure public. Lock/readiness ID mencegah membuka app lain pada port sama. Health endpoint tidak berisi key/user story.

## Pemeriksaan sebelum publikasi

Jalankan tests/audit, `git diff --cached`, secret scanner pilihan pemilik, inspect files/screenshots/history, jangan add .env/vault/db/backups/.runtime/local.properties/signing keys. `npm audit` nol pada pemeriksaan build, bukan jaminan tidak ada kerentanan masa depan. Security reports kirim privat lewat kanal yang pemilik tetapkan; kontak belum diada-adakan.

## Impor banyak key (alpha.2)

Input JSON key mempunyai jalur khusus, berbeda dari backup cerita. Parser tidak menampilkan potongan input dalam error. Satu kolom diproses menjadi entry vault per stage/provider; JSON tidak diautosave. Model/node saja masuk database; key tidak. Browser mengenkripsi satu snapshot batch, Android menyiapkan semua cipher sebelum satu commit. Template source kosong dan tanpa Cortex. Jumlah stage dinamis dengan batas resource; lihat [BULK_API_KEYS](BULK_API_KEYS.md). Database dan vault bukan satu transaksi saat power loss; rollback error biasa diuji pada browser.
