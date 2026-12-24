# Arsitektur NeuNova

## Pilihan teknologi

React 19 + TypeScript strict, Vite 7, CSS variables; Zustand hanya untuk state UI/config runtime. Zod 4 memvalidasi domain dan input eksternal. IndexedDB (`idb`) di Chrome; custom Capacitor 8 Java plugins memakai SQLiteOpenHelper dan Android Keystore. Tidak ada server bisnis. Fetch + AbortController; SSE parser sendiri yang diuji. TanStack Virtual untuk window pesan tinggi variabel. Vitest/RTL/Playwright, Java JUnit dan Android instrumentation.

## Batas tanggung jawab

```
UI/editor → domain service → session-scoped Repository → IndexedDB | SQLite
                      ↓
              Context builder → Orchestrator → Provider adapters → API eksternal
                      ↓                ↓
                rules/local AI      telemetry / queue
                                       ↓
                              memory proposals → validation → versions
```

- Schema `types/domain.ts` sumber kebenaran semua entitas. Default `types/defaults.ts` tidak menganggap model tersedia.
- Repository melarang pembacaan tabel owned tanpa sessionId; memvalidasi put dan read; transaksi atomik. Domain read-modify-write memakai scope locks. Browser Web Locks memberi koordinasi tab; BroadcastChannel memberi invalidation, bukan transmisi data keluar perangkat.
- UI `useLiveQuery` memakai sequence guard agar query lama tidak mengganti hasil baru. Bootstrap tidak mereset database saat error; recovery stream/jobs mengecek Web Locks untuk menghindari mengganggu tab aktif.
- Service tetap terpisah: character save/removal, session fork/delete, lore versions, memory proposal, world tick. Komponen berisi form/presentasi, bukan panggilan HTTP mentah.
- Theme diterapkan ke document root; tiap screen lazy-loaded. Font/ilustrasi dikemas lokal.

## Jalur kirim

1. Kontrol satu generasi per sesi diperoleh sebelum `await` pertama; browser juga Web Lock antar-tab.
2. Consent + key, load session/profile scoped. Preview konteks tidak mengirim request.
3. Bangun rules/identity/characters/mandatory lore/boundaries, optional ranked data, history terpilih, current message; overflow aturan wajib menjadi error jelas.
4. Simpan user + placeholder streaming + update session atomik; draf baru saat request berjalan tidak ditimpa.
5. RequestGate membatasi permintaan aktual global/provider. Executor memilih slot, model, retry/fallback, mencatat hasil dan usage. Stream flush sekitar 250ms.
6. Final commit menambah satu completed round; kegagalan maintenance tidak mengubah narasi lengkap menjadi error.
7. World tick lokal; schedule T2/T3 sesuai route/cadence. Maintenance asinkron bukan 39 request parallel.

## Android

`MainActivity` mendaftarkan Database/Vault/Files. SQLite serial executor, WAL, FK session, transaksi; UPDATE bukan REPLACE menghindari cascade saat menyimpan induk. Vault memakai key non-exportable, AES-GCM per-item dengan scope sebagai AAD. Export mengharuskan pengguna memilih tujuan. Tidak ada permission storage luas, cloud backup otomatis, native HTTP bypass tersembunyi, atau background service.

## Konsistensi dan batas versi alpha

Web Locks melindungi domain penting, tetapi beberapa form masih menyimpan snapshot editor; perubahan simultan banyak tab tidak setara collaborative editing. Tidak ada CRDT atau optimistic revision conflict UI. Native pause flush/journal dan IndexedDB transaksi membantu draf, tetapi power loss tak terduga tetap alasan membuat cadangan. Virtualisasi membatasi DOM, namun query riwayat masih memuat record sesi ke memori; paging storage untuk puluhan ribu pesan masuk roadmap. Database entity relationships selain session sebagian ditegakkan oleh service/import, bukan semua FK SQL individual. Lihat DATABASE dan status ledger.
