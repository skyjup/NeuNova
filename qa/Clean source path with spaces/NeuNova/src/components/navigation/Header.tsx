import { Search, Menu, BookOpen, ChevronRight, LockKeyhole, Command } from 'lucide-react';
import { useRoute, navigate } from '../../app/router';
import { useApp } from '../../app/store';
import { IconButton } from '../common/ui';
const titles: Record<string, string> = {
  '': 'Beranda',
  sessions: 'Sesi cerita',
  chat: 'Sesi cerita',
  explore: 'Jelajahi',
  library: 'Koleksi',
  memory: 'Memori',
  settings: 'Pengaturan',
  cortex: 'Cortex',
  tokens: 'Token Monitor',
};
export function Header() {
  const { parts } = useRoute();
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <IconButton
          label="Buka navigasi"
          className="mobile-menu-button"
          onClick={() => useApp.setState({ mobileMenu: true })}
        >
          <Menu size={21} />
        </IconButton>
        <span className="breadcrumb-workspace">Ruang kreatif</span>
        <ChevronRight size={13} className="breadcrumb-workspace" />
        <strong>{titles[parts[0] ?? ''] ?? 'Beranda'}</strong>
      </div>
      <div className="topbar-actions">
        <button className="command-button" onClick={() => useApp.setState({ commandOpen: true })}>
          <Search size={16} />
          <span>Cari di duniamu...</span>
          <kbd>
            <Command size={10} /> K
          </kbd>
        </button>
        <span className="header-separator" />
        <button
          className="local-status"
          onClick={() => navigate('/settings?tab=privacy')}
          title="Data lokal; AI membutuhkan koneksi ke provider"
        >
          <span className="status-dot" />
          Lokal & privat
        </button>
        <IconButton label="Panduan NeuNova" onClick={() => useApp.setState({ guideOpen: true })}>
          <BookOpen size={18} />
        </IconButton>
        <LockKeyhole className="mobile-lock" size={15} />
      </div>
    </header>
  );
}
