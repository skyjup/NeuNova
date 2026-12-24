import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import {
  Home as HomeIcon,
  MessagesSquare,
  Compass,
  Library as LibraryIcon,
  Settings as SettingsIcon,
  CheckCircle2,
  X,
  AlertCircle,
  Info,
} from 'lucide-react';
import { bootstrap } from './bootstrap';
import { useApp } from './store';
import { navigate, useRoute } from './router';
import { Sidebar } from '../components/navigation/Sidebar';
import { Header } from '../components/navigation/Header';
import { Spinner, Button } from '../components/common/ui';
import { NovaMark } from '../components/common/Brand';
import { AskHost } from '../components/dialogs/Modal';
import { NewSession } from '../components/dialogs/NewSession';
import { CommandPalette } from '../components/dialogs/CommandPalette';
import { Guide } from '../components/dialogs/Guide';
import { applyTheme } from '../themes/engine';
import { setupNative } from './native';
import { redact } from '../core/security/redact';
const Home = lazy(() => import('../features/home/Home'));
const Sessions = lazy(() => import('../features/chat/Sessions'));
const Chat = lazy(() => import('../features/chat/Chat'));
const Explore = lazy(() => import('../features/explore/Explore'));
const Library = lazy(() => import('../features/library/Library'));
const Settings = lazy(() => import('../features/settings/Settings'));
const Memory = lazy(() => import('../features/memory/Memory'));
const Cortex = lazy(() => import('../features/monitors/Cortex'));
const Tokens = lazy(() => import('../features/monitors/Tokens'));
class ErrorBoundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' };
  static getDerivedStateFromError(error: Error) {
    return { error: redact(error) };
  }
  render() {
    return this.state.error ? (
      <div className="fatal-screen">
        <AlertCircle size={32} />
        <h1>Ada yang perlu diperiksa.</h1>
        <p>Data yang sudah tersimpan tidak dihapus.</p>
        <pre>{this.state.error}</pre>
        <Button onClick={() => window.location.reload()}>Muat ulang aplikasi</Button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function Root() {
  const { ready, fatal, settings, newSession, commandOpen, guideOpen, toasts, dismiss } = useApp();
  const { parts, path } = useRoute();
  const page = parts[0] ?? '';
  useEffect(() => {
    void bootstrap().catch(() => undefined);
    let teardown: (() => void) | undefined;
    let disposed = false;
    void setupNative()
      .then((clean) => {
        if (disposed) clean();
        else teardown = clean;
      })
      .catch((e) => useApp.getState().toast(String(e), 'error'));
    return () => {
      disposed = true;
      teardown?.();
    };
  }, []);
  useEffect(() => {
    applyTheme(settings);
  }, [settings]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        useApp.setState({ commandOpen: !useApp.getState().commandOpen });
      }
      if (e.key === 'Escape' && !document.querySelector('[data-modal]')) {
        useApp.setState({ mobileMenu: false });
        document.querySelector<HTMLElement>('.menu-scrim')?.click();
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'n' &&
        !document.querySelector('[data-modal]')
      ) {
        e.preventDefault();
        useApp.setState({ newSession: true });
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    const content = document.querySelector('.workspace-main');
    if (content && page !== 'chat') content.scrollTop = 0;
  }, [path, page]);
  if (fatal)
    return (
      <div className="fatal-screen">
        <NovaMark size={65} />
        <h1>Penyimpanan belum bisa dibuka.</h1>
        <p>{fatal}</p>
        <p>
          Coba Chrome biasa, bukan mode penyamaran. Tutup tab NeuNova lain bila migrasi sedang berlangsung.
          Data tidak direset otomatis.
        </p>
        <Button onClick={() => window.location.reload()}>Coba lagi</Button>
      </div>
    );
  if (!ready)
    return (
      <div className="splash-screen">
        <NovaMark size={68} />
        <h1>NeuNova</h1>
        <Spinner text="Menyiapkan ruang imajinasimu…" />
      </div>
    );
  const screen =
    page === 'sessions' ? (
      <Sessions />
    ) : page === 'chat' ? (
      <Chat key={parts[1]} />
    ) : page === 'explore' ? (
      <Explore />
    ) : page === 'library' ? (
      <Library key={path} />
    ) : page === 'settings' ? (
      <Settings />
    ) : page === 'memory' ? (
      <Memory />
    ) : page === 'cortex' ? (
      <Cortex />
    ) : page === 'tokens' ? (
      <Tokens />
    ) : (
      <Home />
    );
  return (
    <div
      className={`app-shell ${settings.sidebarCollapsed ? 'sidebar-is-collapsed' : ''} ${page === 'chat' ? 'chat-active' : ''}`}
    >
      <Sidebar />
      <div className="workspace">
        <Header />
        <main className={`workspace-main ${page === 'chat' ? 'chat-main' : ''}`} id="main-content">
          <ErrorBoundary key={path}>
            <Suspense fallback={<Spinner text="Membuka ruang…" />}>{screen}</Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Navigasi mobile">
        {[
          { id: '', label: 'Beranda', icon: HomeIcon },
          { id: 'sessions', label: 'Sesi', icon: MessagesSquare },
          { id: 'explore', label: 'Jelajahi', icon: Compass },
          { id: 'library', label: 'Koleksi', icon: LibraryIcon },
          { id: 'settings', label: 'Pengaturan', icon: SettingsIcon },
        ].map((n) => (
          <button
            key={n.id}
            className={page === n.id || (n.id === 'sessions' && page === 'chat') ? 'active' : ''}
            onClick={() => navigate(`/${n.id}`)}
          >
            <n.icon size={20} />
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
      {newSession && <NewSession />}
      {commandOpen && <CommandPalette />}
      {guideOpen && <Guide />}
      <AskHost />
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div className={`toast ${t.kind}`} key={t.id}>
            {t.kind === 'error' ? (
              <AlertCircle size={18} />
            ) : t.kind === 'info' ? (
              <Info size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{t.text}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Tutup notifikasi">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
export function App() {
  return (
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  );
}
