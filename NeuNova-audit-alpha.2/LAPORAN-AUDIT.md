# NeuNova — laporan audit 0.1.0-alpha.2

**Status: audit selesai untuk ruang lingkup di bawah; semua perbaikan menunggu izin.**

Tidak ada perubahan pada kode aplikasi, desain, format JSON API, ZIP rilis, ataupun APK. Sebanyak **215 file sumber** diperiksa dan masih identik dengan sumber alpha.2 yang sudah diserahkan. Pengujian menggunakan data sintetis dan browser pengujian terpisah, bukan data percakapan atau kunci asli pengguna.

## Ringkasan

Ditemukan **6 kelompok bug yang berhasil direproduksi**: 4 berprioritas tinggi dan 2 sedang. Tautan lore manual antarpercakapan **belum tersedia** dan dicatat sebagai penambahan fitur yang diminta, bukan sebagai kebocoran data yang sudah terjadi.

| ID | Prioritas | Temuan | Dampak |
| --- | --- | --- | --- |
| B1 | Tinggi | Respons AI berformat tertentu dapat menimpa memori terlindungi | Fakta yang dikunci pengguna dapat berubah, baik pada memori panjang maupun pendek |
| B2 | Tinggi | Regenerasi menghapus jawaban lama sebelum memastikan proses baru dapat berjalan | Jawaban lama hilang walaupun kunci tidak tersedia atau izin provider sudah dicabut; memori terkait ikut menjadi belum pasti |
| B3 | Sedang | Antrean lama mengabaikan sakelar pemeliharaan latar per percakapan | Permintaan pemeliharaan masih dapat dimulai saat sakelar sesi sudah mati, jika sakelar global dan izin provider masih aktif |
| B4 | Sedang | Memori pendek kedaluwarsa tidak benar-benar aktif setelah dipulihkan | UI menyatakan aktif, tetapi narator tetap tidak mendapat memori tersebut |
| B5 | Tinggi | Editor lore yang terbuka di tab lain menyimpan salinan usang | Perubahan terbaru dapat tertimpa; penghapusan dari tab usang dapat kehilangan versi terbaru bahkan dari riwayat pemulihan |
| B6 | Tinggi | Dua tab dengan vault terbuka saling menimpa penyimpanan kunci | Kunci tambahan yang sudah disimpan tab pertama dapat hilang dari vault setelah tab kedua menyimpan |

## Isolasi percakapan: hasil yang sudah terbukti

Tiga pengujian kontrol tambahan lulus:

1. Konteks narator A berisi lore, memori panjang, dan memori pendek A; penanda unik milik B tidak masuk.
2. Usulan pembaruan memori A yang menyebut ID memori B ditolak, untuk kedua lapisan memori.
3. Menghapus percakapan A tidak mengubah lore atau memori panjang/pendek B.

Dengan demikian, **tidak ditemukan pencampuran otomatis antarpercakapan pada skenario yang diuji**. Ini bukan klaim bahwa seluruh kemungkinan kebocoran atau kondisi balapan sudah selesai diaudit.

Duplikasi sesi/checkpoint yang dipilih pengguna memang dapat membuat salinan data dengan ID dan kepemilikan sesi baru. Salinan itu berbeda dari memori bersama yang terus tersinkron. Fitur tautan lore yang diminta tidak boleh memperkenalkan sinkronisasi memori.

## Rincian bug dan rencana perbaikan untuk disetujui

### B1 — Perlindungan memori dapat dilewati

**Pemicu:** respons pemeliharaan AI menggunakan `action: "add"`, tetapi sekaligus memberikan `memoryId` milik memori yang sudah ada dan dilindungi.

**Hasil uji:** isi memori berubah menjadi isi baru, sementara `protected` tetap bernilai `true`. Berhasil direproduksi pada memori panjang dan pendek. Pengujian memakai respons sintetis; tidak mengklaim provider nyata sudah pernah menghasilkan format ini.

**Penyebab:** pemeriksaan perlindungan hanya diterapkan jika aksi bukan `add`, tetapi aksi `add` masih dapat memakai rekaman lama sebagai target.

**Lokasi:** `src/memory/engine.ts:138–170`.

**Usulan:** bedakan secara ketat operasi tambah dan pembaruan; tolak kombinasi `add` dengan ID target lama. Semua perubahan terhadap rekaman lama harus memeriksa perlindungan dan lingkup percakapan. Tambahkan regresi untuk kedua lapisan memori.

### B2 — Jawaban lama hilang saat regenerasi gagal dimulai

**Langkah pemicu:**

1. Percakapan memiliki satu jawaban AI lengkap.
2. Kunci tidak tersedia, misalnya vault belum dibuka setelah muat ulang, atau izin provider dimatikan.
3. Tekan **Buat ulang respons**.

**Hasil uji:** proses menolak permintaan tanpa menghubungi provider, tetapi jawaban lama sudah dihapus, jumlah putaran berkurang, dan memori yang merujuk jawaban itu berubah dari aktif menjadi belum pasti.

**Penyebab:** `regenerate()` memanggil penghapusan/invalidation sebelum `sendMessage()` memeriksa kesiapan.

**Lokasi:** `src/ai/orchestrator/chat.ts:251–261`.

**Usulan:** periksa kesiapan terlebih dahulu dan pertahankan jawaban lama selama regenerasi. Penggantian jawaban serta perubahan memori harus dilakukan secara atomik setelah pengganti berhasil; kegagalan atau pembatalan tidak boleh menghilangkan jawaban lama.

### B3 — Pemeliharaan latar sesi yang dimatikan masih dapat berjalan

**Pemicu:** sudah ada tugas memori berstatus menunggu; pemeliharaan dimatikan pada percakapan tersebut, tetapi pengaturan global dan izin provider masih aktif.

**Hasil uji:** worker memanggil adapter AI satu kali dan menandai tugas selesai. Panggilan ini ditangkap fixture; tidak ada permintaan berbayar yang dikirim dalam audit.

**Penyebab:** worker memeriksa sakelar global, lalu memeriksa rute dan versi percakapan, tetapi tidak memeriksa kembali `backgroundJobs` milik sesi sebelum menjalankan tugas lama.

**Lokasi:** `src/ai/orchestrator/queue.ts:100–129`.

**Usulan:** baca ulang pengaturan efektif sesi saat tugas akan dimulai dan sebelum menerapkan hasil. Jangan jalankan tugas menunggu dari sesi yang pemeliharaannya dimatikan. Tambahkan uji perubahan pengaturan saat antrean belum berjalan.

**Batas temuan:** ini bukan bukti bahwa sakelar izin provider global dapat dilewati. Kasus yang diuji tetap memiliki izin global aktif.

### B4 — Memori pendek terlihat aktif, tetapi tetap dikeluarkan dari konteks

**Pemicu:** memori pendek sudah kedaluwarsa dan diarsipkan, lalu pengguna memilih **Aktifkan kembali** atau memulihkan versi sebelum kedaluwarsa.

**Hasil uji:** status menjadi `active`, tetapi tanggal kedaluwarsa lama masih tersimpan. Konteks narator tidak menyertakan memori itu walaupun anggaran konteks mencukupi. Pemeliharaan berikutnya juga dapat mengarsipkannya lagi.

**Lokasi:** `src/memory/engine.ts:82–115`, pemilihan memori di `src/ai/context/builder.ts`.

**Usulan:** reaktivasi eksplisit memperbarui masa berlaku memori pendek dengan informasi yang jelas bagi pengguna, mencatat perubahan dalam riwayat, dan tetap mematuhi batas kapasitas. Pemulihan tidak boleh menyatakan berhasil aktif jika memori langsung dianggap kedaluwarsa.

### B5 — Lore usang di tab lain dapat menimpa atau menghilangkan perubahan terbaru

**Langkah browser yang sudah direproduksi:**

1. Buka lore yang sama di dua tab.
2. Tab A memperbarui isi dan menunggu penyimpanan selesai.
3. Editor tab B tetap menampilkan isi lama, meskipun database sudah berisi pembaruan A.
4. Mengganti judul saja di B ikut menulis kembali isi lama dan menimpa isi terbaru.
5. Jika A menyimpan pembaruan berikutnya lalu B menghapus lore, snapshot penghapusan memakai isi usang B.

**Hasil uji:** revisi terakhir sebelum penghapusan tidak ada lagi di entri aktif maupun riwayat versi. Ini lebih dari masalah tampilan.

**Penyebab:** state editor tidak diselaraskan dengan revisi yang datang, penyimpanan tidak mendeteksi konflik revisi, dan penghapusan menyimpan snapshot dari objek editor alih-alih membaca versi terakhir di dalam lock.

**Lokasi:** `src/lore/LoreEditor.tsx:37–100`; `src/lore/engine.ts:43–100`.

**Usulan:** sinkronkan editor yang tidak sedang diedit; jika ada edit lokal dan revisi luar, tampilkan konflik tanpa menimpa diam-diam. Gunakan pemeriksaan revisi saat menyimpan dan ambil snapshot terbaru saat menghapus. Ini juga fondasi penting sebelum menambah lore tertaut.

### B6 — Kunci vault hilang saat disimpan dari dua tab

**Langkah browser yang sudah direproduksi:**

1. Buat vault terenkripsi dengan kunci uji T1.
2. Buka dan unlock vault di dua tab.
3. Impor tambahan T14 dari tab A.
4. Impor tambahan T15 dari tab B, setelah penyimpanan A selesai.
5. Buka tab baru dan unlock vault lagi.

**Hasil uji:** kunci yang persisten hanya T1 dan T15; T14 hilang. Tab A masih mengingat T14 sementara di RAM sehingga kondisi ini bisa tersembunyi sampai reload.

**Penyebab:** masing-masing tab mengenkripsi snapshot RAM miliknya. Lock pada impor tidak menyegarkan snapshot tab lain sebelum penulisan; antrean serial vault juga hanya berlaku dalam satu runtime.

**Lokasi:** `src/core/security/vault.ts:125–150` dan alur `applyStageKeys()`.

**Usulan:** serialisasikan penulisan lintas tab dan gabungkan perubahan terhadap snapshot terenkripsi terbaru, atau tolak penulisan dari vault usang sampai disegarkan. Pergantian kata sandi/lock serta kegagalan penyimpanan juga harus aman. Jangan menulis kunci dalam bentuk plaintext.

**Batas temuan:** tidak ditemukan pengiriman kunci ke pihak lain dalam uji ini. Masalah yang terbukti adalah kehilangan pembaruan penyimpanan browser. UX satu kolom JSON, pemetaan stage, dan dukungan T14/T15 tidak perlu dirombak.

## Fitur lore yang diminta — belum diimplementasikan

Pilihan pengguna: **tautkan lore pilihan antarpercakapan, dengan sinkronisasi perubahan**.

Rancangan yang diajukan:

- Lore baru tetap lokal untuk percakapannya secara default.
- Pengguna memilih bagian lore dan percakapan tujuan secara eksplisit.
- Hanya bagian yang ditautkan yang tersinkron; lore lain tidak ikut dibagikan.
- Tampilkan penanda tautan dan lingkup dampak sebelum perubahan.
- Sediakan pemutusan tautan dengan mempertahankan salinan lokal.
- Memori panjang, memori pendek, sumber pesan, dan riwayat memori tetap terikat pada percakapan masing-masing; tidak menjadi data sinkronisasi lore.
- Backup/impor, penghapusan percakapan, kapasitas lore, dan konteks narator harus diuji untuk data lokal maupun tertaut.
- Pertahankan desain yang disetujui dan alur satu JSON API.

Saat ini belum ada skema relasi maupun kontrol UI untuk tautan tersebut. Impor/duplikasi yang ada membuat salinan, bukan tautan sinkron. Penambahan fitur ini memerlukan persetujuan implementasi, terpisah dari temuan bug.

## Bukti pengujian

| Pemeriksaan | Hasil |
| --- | --- |
| TypeScript typecheck | Lulus |
| Format kode | Lulus |
| Suite unit/integrasi yang sudah ada | 88/88 lulus, 7 file |
| Tes skrip launcher | 3/3 lulus |
| Alur Playwright yang sudah ada | 10/10 lulus, tanpa retry, 42,8 detik |
| Audit tambahan isolasi dan perilaku aman | 11 kasus: 3 kontrol lulus, 8 assertion gagal yang membuktikan B1–B5 |
| Audit tambahan browser | 4 pemeriksaan mereproduksi B5a/B5b/B5c dan B6 |
| Permintaan provider pada audit browser tambahan | 0 |
| Error halaman pada audit browser tambahan | 0 |
| Integritas 215 file sumber terhadap alpha.2 yang diserahkan | Tidak ada perubahan |

**Delapan assertion yang gagal adalah bukti bug pada kode asli, bukan perbaikan yang sudah lulus.** Tes yang sudah ada belum mencakup kondisi-kondisi tepi ini. Satu bug dapat memiliki beberapa kasus uji sehingga jumlah tes gagal bukan jumlah bug.

Reproduksi dan log audit disimpan terpisah di `/home/user/qa/bug-audit-alpha2/`, termasuk `scoped-data.audit.test.ts`, `targeted-results.json`, `browser-audit.mjs`, dan `browser-results.json`.

Batas audit: tidak memakai kunci provider asli, tidak menguji autentikasi/model langsung, tidak menjalankan Android pada perangkat, dan tidak menguji Windows native pada tahap ini. Ini bukan sertifikasi bebas bug atau audit keamanan menyeluruh.

## Mitigasi sementara

Sebelum perbaikan disetujui:

- Edit lore dan simpan kunci dari **satu tab saja**; jangan membuka beberapa vault aktif sekaligus.
- Jangan menekan regenerasi jika kunci/vault/izin belum siap; simpan backup cerita penting terlebih dahulu.
- Jangan mengandalkan tombol perlindungan memori sebagai satu-satunya pengaman terhadap respons AI yang salah format.
- Jika perlu menghentikan semua permintaan AI, matikan izin provider global. Jangan hanya mengandalkan sakelar pemeliharaan per sesi untuk antrean yang sudah ada.

## Gerbang persetujuan

**Belum ada perbaikan diterapkan.** Mohon pilih: izinkan keenam perbaikan beserta tautan lore manual, izinkan perbaikan bug saja, atau tentukan ID bug yang ingin dikerjakan lebih dahulu. Jika ditemukan masalah lain di luar ruang lingkup yang disetujui, masalah itu dilaporkan dahulu sebelum perbaikannya dikerjakan.
