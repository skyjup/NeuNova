# Mesin lore

Batas hard versi ini 54.000 karakter per sesi (setting dapat menurunkan). Story rules ikut diperhitungkan ketika sesi dibuat; paket melewati pemeriksaan jumlah. Model schema memiliki `title/category/content/keywords/mandatory/version`, section ID/session/timestamps. Kategori default + kategori buatan pengguna; reassignment via select.

## Editor nyata

Autosave 650 ms, scoped lock, unmount flush, status tersimpan/gagal, capacity. Memilih bagian baru menunggu ID-nya—tidak mengedit section sebelumnya ketika query belum selesai. Search across title/category/content; find/replace literal (bukan eval regex), undo/redo lokal 60 snapshots. Riwayat sebelum edit dan penghapusan memuat content/title/category/mandatory/keywords. Recycle restore menciptakan revisi; kategori custom dapat dibuat. Story asset editor mempertahankan section, bukan meratakan semua lore menjadi satu text blob.

## Retrieval

Mandatory section selalu dipertahankan walau tak cocok keyword. Optional ranking lexical NFKC + title/keywords/content, relevance-normalized length. Pilih dalam budget; dedup normalized content; source internal `id@version` tersedia di preview konteks. Tidak mengirim seluruh 54.000 karakter secara default. Jika mandatory melebihi budget, prompt ditolak secara jelas, bukan aturan dipotong.

## Import/export

Lore package adalah JSON terkontrol; import section mendapat ID baru dan scope target, kapasitas gabungan diperiksa. Arbitrary script/archive/filepath tidak dieksekusi. Category muncul dari field entry meski kategori asal tidak ada; pengguna dapat mengorganisasikan ulang. “Organize” saat ini kategori/reassignment, bukan drag-and-drop ordering semua section. Category deletion/rename transactional bulk UI belum tersedia; roadmap mempertahankan kebutuhan itu.

## Versi

Perubahan dicatat; default 100edit snapshots per sesi dengan retention config. Deletion snapshots tidak dipangkas sehingga restore tetap tersedia. Autosave in-flight dan delete diserialisasi; dirty flag mencegah unmount menghidupkan ulang entry yang dihapus. Tidak ada jaminan collaborative edit dari banyak tab—gunakan satu editor per section.

Tes: limit tidak menimpa valid data, mandatory overflow, ranking/dedup, flags dalam versions, deletion restore history, E2E autosave/reload/nested dialog. Unicode length memakai JS string length (UTF-16 units); label “karakter” bukan grapheme count yang persis untuk emoji gabungan.
