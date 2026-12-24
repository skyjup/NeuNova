import {
  Home,
  MessagesSquare,
  Compass,
  Library,
  Brain,
  Activity,
  ChartNoAxesCombined,
  Settings,
  Plus,
  ChevronDown,
  PanelLeftClose,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Brand } from '../common/Brand';
import { useApp } from '../../app/store';
import { useRoute, navigate } from '../../app/router';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import { saveSettings } from '../../app/bootstrap';
import { safeImage } from '../../import-export/packages';
import { useAction } from '../common/ui';
export function Sidebar() {
  const { parts } = useRoute();
  const current = parts[0] ?? '';
  const { profile, settings, mobileMenu } = useApp();
  const { run } = useAction();
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const active = sessions.filter((s) => s.status === 'active');
  const go = (path: string) => {
    navigate(path);
    useApp.setState({ mobileMenu: false });
  };
  const links = [
    { id: '', label: 'Beranda', icon: Home },
    { id: 'sessions', label: 'Sesi cerita', icon: MessagesSquare, badge: active.length || undefined },
    { id: 'explore', label: 'Jelajahi', icon: Compass },
    { id: 'library', label: 'Koleksi', icon: Library },
    { id: 'memory', label: 'Memori', icon: Brain },
  ];
  return (
    <>
      <div
        className={`mobile-scrim ${mobileMenu ? 'visible' : ''}`}
        onClick={() => useApp.setState({ mobileMenu: false })}
      />
      <aside
        className={`sidebar ${mobileMenu ? 'mobile-open' : ''} ${settings.sidebarCollapsed ? 'collapsed' : ''}`}
      >
        <button className="brand-button" aria-label="NeuNova Beranda" onClick={() => go('/')}>
          <Brand />
        </button>
        <button className="workspace-picker" onClick={() => go('/settings?tab=profile')}>
          <span className="workspace-icon">
            <Sparkles size={15} />
          </span>
          <span>
            Ruang pribadiku<small>Local workspace</small>
          </span>
          <ChevronDown size={14} />
        </button>
        <button
          className="new-story-button"
          onClick={() => useApp.setState({ newSession: true, mobileMenu: false })}
        >
          <Plus size={18} />
          <span>Cerita baru</span>
          <kbd>⌘ N</kbd>
        </button>
        <nav aria-label="Navigasi utama">
          <div className="nav-group-label">RUANG KREATIF</div>
          {links.map((link) => (
            <button
              key={link.id}
              className={`nav-item ${current === link.id || (link.id === 'sessions' && current === 'chat') ? 'active' : ''}`}
              onClick={() => go(`/${link.id}`)}
              title={link.label}
            >
              <link.icon size={19} />
              <span>{link.label}</span>
              {link.badge ? <span className="nav-count">{link.badge}</span> : null}
            </button>
          ))}
          <div className="nav-group-label ai-label">
            AI CORE<span className="tiny-spark">✦</span>
          </div>
          <button
            className={`nav-item ${current === 'cortex' ? 'active' : ''}`}
            onClick={() => go('/cortex')}
            title="Cortex"
          >
            <Activity size={19} />
            <span>Cortex</span>
            <span className="nav-dot" />
          </button>
          <button
            className={`nav-item ${current === 'tokens' ? 'active' : ''}`}
            onClick={() => go('/tokens')}
            title="Token Monitor"
          >
            <ChartNoAxesCombined size={19} />
            <span>Token Monitor</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button className="local-note" onClick={() => go('/settings?tab=privacy')}>
            <ShieldCheck size={17} />
            <span>
              Dunia milikmu.
              <br />
              <strong>Tersimpan di perangkatmu.</strong>
            </span>
          </button>
          <button
            className={`nav-item ${current === 'settings' ? 'active' : ''}`}
            onClick={() => go('/settings')}
            title="Pengaturan"
          >
            <Settings size={19} />
            <span>Pengaturan</span>
          </button>
          <div className="sidebar-divider" />
          <div className="sidebar-profile">
            <button className="profile-button" onClick={() => go('/settings?tab=profile')}>
              <span className="avatar">
                {profile.avatar ? (
                  <img src={safeImage(profile.avatar)} alt="" />
                ) : (
                  profile.name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span>
                <strong>{profile.name}</strong>
                <small>Biarkan imajinasi hidup</small>
              </span>
            </button>
            <button
              className="collapse-button"
              aria-label="Lipat sidebar"
              onClick={() =>
                void run(() => saveSettings({ ...settings, sidebarCollapsed: !settings.sidebarCollapsed }))
              }
            >
              <PanelLeftClose size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
