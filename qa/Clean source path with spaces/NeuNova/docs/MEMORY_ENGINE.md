# Mesin memori

## Kontrak

Long-memory maksimum 20 paragraf aktif, maintenance default 5 completed user+assistant rounds. Short maksimum 5, default 2 completed paired user messages. Configurable downward; tidak ada filler untuk memenuhi kapasitas. Gemini hanya membaca memori; yang menulis ialah manual UI atau T2/T3 melalui proposal tervalidasi.

Fields: id/sessionId/layer/category/content/sourceMessageIds/sourceType/confidence/status/version/protected/expiresAt/createdAt/updatedAt. Source types confirmed, belief, player, observation, interpretation. Unknown/uncertain bukan fakta pasti. Interpretasi bukan izin menentukan emosi/pikiran pemain.

## Pipeline dan perlindungan

JSON `{changes: [...]}` diperiksa Zod; source IDs harus dalam jendela job; archive/update membutuhkan existing scoped ID; protected record tidak boleh diubah AI. Normalized duplicate diabaikan. Deteksi kontradiksi lexical-negation menurunkan confidence dan memberi uncertain—bukan mesin logika universal. Long archive otomatis butuh confidence ≥0.9 dan selalu versioned. Short expiry 7 hari dibuat otomatis, diarsipkan + log (tidak hard delete); protected tidak expired otomatis. Gagal parse/update mempertahankan valid state. Capacity reactivation juga diperiksa, tidak bisa bypass dengan menghidupkan arsip.

Tiap perubahan: row + before/after snapshot + log dalam transaksi. Edit/delete pesan meningkatkan continuityEpoch dan menandai derived memory uncertain dengan jejak. Job epoch lama ditolak. Duplicate no-history membersihkan sumber dan menurunkan kepastian.

## UI

Memori dapat dibuka per sesi atau layar Memori dengan pemilihan sesi. Tab panjang/pendek, search/category/source/confidence/protection, manual add/edit, archive confirmation, restore, riwayat before/after untuk compare. Archive bukan penghapusan permanen. Restore versi membuat versi baru; `restoreMemory` mengembalikan keadaan sebelum perubahan yang dipilih. Memori yang kosong tidak ditampilkan sebagai data demo.

## Retensi dan biaya

Default100versi otomatis/sesi, configurable; log terkait ikut dipangkas. Manual versions tetap untuk reversibility. Rekaman aktif tidak dipangkas oleh retention. Panggilan hanya jadwal/route aktif. Payload source dan existing memories dibudgetkan; bila berlebih job gagal dengan alasan, tidak merusak data. Tidak ada fabricated compression atau kapasitas 20 sebagai 20 wajib.

## Bukti dan keterbatasan

Tests foundation/domain/orchestration mencakup schedule, caps, source rejection, protected, dedup, contradictions, history/restore, expiry, malformed JSON, stale epoch. Fixture terpisah dari app. Semantic truth/coherence pada percakapan panjang dan account-specific model behavior masih harus diuji live. Memory provenance historis dapat merujuk pesan yang sengaja dihapus; UI menampilkan ID, tidak menganggapnya tetap terverifikasi.
