# Konfigurasi API

## Alur aman

1. Pilih Pengaturan → Provider AI; beri izin konteks untuk generasi/maintenance.
2. Tempel seluruh JSON pada satu kolom **JSON seluruh API**, lalu **Simpan semua API**. T1–T13 = 39 key tanpa Cortex; T14/T15 dan seterusnya didukung. Format/template ada di [BULK_API_KEYS](BULK_API_KEYS.md). Browser default ephemeral; aktifkan vault password ≥12 karakter jika ingin persist. Android AES-GCM Keystore tidak membutuhkan password browser.
3. Buka bagian pengaturan lanjutan per provider, pilih stage, lalu ambil daftar model dari API. Pilih ID yang benar-benar muncul pada akunmu; tes model mengirim prompt diagnostik kecil, bukan data cerita.
4. Default Gemini yang diminta belum diverifikasi. Ganti ID jika API menolak. OpenRouter route/free dan kuota dapat berubah. Fallback hanya dalam provider yang sama.
5. Sesi → AI sesi dapat menimpa key/model/config mesin. Override key sesi menang atas key stage; menghapus override kembali memakai stage terpilih.

## Endpoint tetap

| Provider   | Daftar model                                              | Generasi                                                                   |
| ---------- | --------------------------------------------------------- | -------------------------------------------------------------------------- |
| Gemini     | `https://generativelanguage.googleapis.com/v1beta/models` | `models/{encodedId}:generateContent` atau `:streamGenerateContent?alt=sse` |
| OpenRouter | `https://openrouter.ai/api/v1/models`                     | `/chat/completions`                                                        |
| Groq       | `https://api.groq.com/openai/v1/models`                   | `/chat/completions`                                                        |

Gemini menggunakan `x-goog-api-key`, lainnya Authorization Bearer. Tidak ada key querystring, configurable arbitrary endpoint, atau proxy pihak ketiga. Gemini generateContent masih menjadi adapter; tidak berpura-pura memakai API lain. Daftar Gemini dipaginasi sampai 10 halaman. Tes model memeriksa ID di daftar lalu panggilan nyata; daftar saja tidak menjamin akses generation/kuota.

## Error

- 401/403: key/akses; tidak retry atau fallback membabi buta.
- 400: konfigurasi invalid; error terlihat, tidak mengganti prompt diam-diam.
- 404: coba ID fallback yang dikonfigurasi.
- 429/5xx/network: retry terbatas dengan backoff; timeout per percobaan.
- Stream parsial: simpan isi yang diterima, tidak retry otomatis setelah chunk pertama.
- JSON memori invalid: job failed; valid memory tetap utuh.
- CORS/firewall/offline: tampilkan error nyata. Jangan nonaktifkan keamanan Chrome atau mengirim key ke proxy tidak tepercaya.

Structured memory menggunakan JSON-in-text + Zod, bukan klaim semua model mendukung JSON schema mode. Tokenizer lokal adalah estimasi. Input/output/cache/reasoning dan biaya dipakai bila provider melaporkan; harga manual baru memberi estimated cost jika lengkap. Tidak ada harga pasar di-hardcode.

## Belum terverifikasi

Tidak ada credential dari pengguna dalam build ini, jadi **tidak ada live authenticated generation/model availability/quota verification**. Automated fixtures hanya di tests. Jika memakai perangkat Android lama, perbarui WebView. Masing-masing provider memproses prompt menurut kebijakan mereka; NeuNova tidak menentukan retensi upstream.
