# UI, visual, dan aksesibilitas

## Bahasa visual

NeuNova punya original angular-N mark, bidang obsidian/netral, lavender/violet restrained, border tipis dan hirarki editorial. Artwork original generated untuk 3 template lokal; bukan gambar referensi yang disalin. Hero berfungsi preview/start session, bukan slide dekoratif palsu. Inter variable lokal + OFL; ukuran font berasal setting. Hindari semua copy bold, neon berlebihan, konten dummy, atau istilah statistik yang mengesankan API sudah diuji.

## Navigasi

Desktop sidebar + breadcrumb; mobile bottom nav 5 utama dan menu untuk Memory/Cortex/Tokens. Lazy screens Home/Sessions/Chat/Explore/Library/Settings/Memory/Cortex/Tokens. Ctrl/⌘K command palette, Ctrl/⌘N new story (tidak mengganggu dialog aktif). Active-state menggambarkan rute nyata. Menu/options memicu domain service atau dialog nyata.

## Tema

Midnight/Obsidian/Celestial/Violet/Light/Custom persisted. Custom palette validated #RRGGBB; wallpaper data URI PNG/JPEG/WebP lokal dengan ukuran dibatasi. Intensity/transparency/blur/font/size/radius/motion/chat style. Reduced-motion OS dihormati. Tidak ada resource network untuk font/CSS/artwork.

## Form dan safety

Field label nyata, button role/aria-label, switch aria-checked; dialog portal/trap Tab/Escape topmost/focus restore. Native Back keyboard→dialog→dropdown/menu→history→home→exit. Toast aria-live. Destructive actions confirmation, backup sebelum delete disarankan; restore defaults form bukan langsung mereset data. Provider errors jangan menyertakan key. Mask/unmask bersifat tindakan pengguna.

## Layout yang diuji

1440 desktop, 390×844 mobile, beberapa intermediate dalam E2E. Tidak ada horizontal overflow pada main navigation. Chat scroll sendiri, composer tetap, mobile safe-area/bottom nav, tab editor bisa horizontal scroll. VirtualMessages menggunakan estimated heights+ResizeObserver; scroll otomatis tanpa CSS smooth agar tidak melawan virtualizer, stop pin saat user scroll up. Initial parent-ref timing diverifikasi untuk pembuka pendek juga.

## Belum sertifikasi

Tidak mengklaim WCAG AA audit lengkap atau performa low-end Android. Perlu screen-reader/TalkBack, external keyboard/focus, contrast semua custom palette, largest text 200%, orientation/multiwindow, safe-area native API 36, keyboard IME composition, native predictive back both edges. User colors bisa mengurangi kontras; default harus tetap terbaca. Native hardware checklist ada di ANDROID.
