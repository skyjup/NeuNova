import { useState } from 'react';
import {
  Search,
  MessagesSquare,
  BookOpen,
  ArrowUpRight,
  Settings,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { Modal } from './Modal';
import { repo } from '../../database/repositories/repository';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { useApp } from '../../app/store';
import { navigate } from '../../app/router';
export function CommandPalette() {
  const [query, setQuery] = useState('');
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const { data: stories } = useLiveQuery(() => repo.all('imported_assets'), [], []);
  const { data: characters } = useLiveQuery(() => repo.all('characters'), [], []);
  const close = () => useApp.setState({ commandOpen: false });
  const go = (path: string) => {
    navigate(path);
    close();
  };
  const q = query.toLowerCase();
  return (
    <Modal title="Cari di duniamu" onClose={close}>
      <div className="command-search">
        <Search size={20} />
        <input
          autoFocus
          aria-label="Pencarian global"
          placeholder="Cerita, karakter, dunia, atau perintah…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <kbd>ESC</kbd>
      </div>
      <div className="command-results">
        {!query && (
          <>
            <span className="eyebrow">AKSES CEPAT</span>
            <button
              onClick={() => {
                close();
                useApp.setState({ newSession: true });
              }}
            >
              <Plus size={18} />
              <span>Buat cerita baru</span>
              <kbd>⌘ N</kbd>
            </button>
            <button onClick={() => go('/settings?tab=providers')}>
              <Settings size={18} />
              <span>Hubungkan provider AI</span>
              <ArrowUpRight size={15} />
            </button>
            <button onClick={() => go('/explore')}>
              <Sparkles size={18} />
              <span>Temukan sebuah dunia</span>
              <ArrowUpRight size={15} />
            </button>
          </>
        )}
        <span className="eyebrow">SESI & KOLEKSI</span>
        {sessions
          .filter((s) => s.title.toLowerCase().includes(q))
          .slice(0, 8)
          .map((s) => (
            <button key={s.id} onClick={() => go(`/chat/${s.id}`)}>
              <MessagesSquare size={18} />
              <span>
                {s.title}
                <small>Sesi cerita · {s.genre}</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        {stories
          .filter((s) => `${s.data.title} ${s.data.description}`.toLowerCase().includes(q))
          .slice(0, 5)
          .map((s) => (
            <button key={s.id} onClick={() => go('/library?tab=stories')}>
              <BookOpen size={18} />
              <span>
                {s.data.title}
                <small>Paket cerita · {s.data.genre}</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        {characters
          .filter((c) => c.name.toLowerCase().includes(q))
          .slice(0, 5)
          .map((c) => (
            <button key={c.id} onClick={() => go('/library?tab=characters')}>
              <Users size={18} />
              <span>
                {c.name}
                <small>Karakter</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
          ))}
      </div>
      <div className="command-footer">Pencarian lokal. Tidak ada data yang dikirim ke provider.</div>
    </Modal>
  );
}
