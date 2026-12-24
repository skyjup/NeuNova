import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Plus,
  Feather,
  BookOpen,
  ShieldCheck,
  Brain,
  Orbit,
  Clock3,
  ChevronRight,
} from 'lucide-react';
import { PageHeading, SectionTitle, TextLink, Button, timeAgo } from '../../components/common/ui';
import { useApp } from '../../app/store';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import { StoryCard } from '../../components/common/StoryCard';
import { StoryPreview } from '../../components/dialogs/StoryPreview';
import type { Story } from '../../types/domain';
import { navigate } from '../../app/router';
import { safeImage } from '../../import-export/packages';
export default function Home() {
  const { profile } = useApp();
  const { data: stories } = useLiveQuery(() => repo.all('imported_assets'), [], []);
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const [preview, setPreview] = useState<Story>();
  const featured = stories.find((s) => s.id === 'story-aetherfall') ?? stories[0];
  const active = sessions
    .filter((s) => s.status === 'active')
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
  return (
    <div className="page home-page">
      <PageHeading
        eyebrow={`RUANG UNTUK IMAJINASIMU`}
        title={
          <>
            Selamat datang, <span className="accent-text">{profile.name}.</span>
          </>
        }
        description="Dunia baru, karakter tak terlupakan, dan cerita yang tumbuh bersamamu."
        actions={
          <Button onClick={() => useApp.setState({ newSession: true })}>
            <Plus size={17} />
            Cerita baru
          </Button>
        }
      />
      <div className="home-tabs">
        <span className="selected">
          Untukmu
          <span className="tab-dot" />
        </span>
        <button onClick={() => navigate('/sessions')}>
          Cerita terakhir{active.length > 0 && <span className="tab-counter">{active.length}</span>}
        </button>
        <span className="home-tabs-note">
          <Sparkles size={13} /> Sedikit inspirasi, kemungkinan tak terbatas.
        </span>
      </div>
      {featured && (
        <section className="hero-world">
          <img
            className="hero-art"
            src={safeImage(featured.data.cover)}
            alt="Kota Aetherfall melayang di bawah langit senja violet"
          />
          <div className="hero-shade" />
          <div className="hero-content">
            <div className="hero-eyebrow">
              <span className="hero-star">✦</span> DUNIA PILIHAN <span className="hero-new">ORIGINAL</span>
            </div>
            <h2>
              Di sinilah
              <br />
              ceritamu <em>hidup.</em>
            </h2>
            <p>
              Langit bukan lagi batas.
              <br />
              Temukan rahasia di dunia Aetherfall.
            </p>
            <button className="hero-button" onClick={() => setPreview(featured)}>
              Jelajahi Aetherfall
              <ArrowUpRight size={18} />
            </button>
          </div>
          <div className="hero-world-label">
            <span className="status-dot" />
            AETHERFALL
            <span className="hero-label-separator" />
            Fantasi · Dunia terbuka
          </div>
          <div className="hero-counter">
            <span />
            01 <span className="muted">/ 03</span>
          </div>
        </section>
      )}
      <div className="quick-actions">
        <button onClick={() => useApp.setState({ newSession: true })}>
          <span className="quick-icon violet">
            <Feather size={19} />
          </span>
          <span>
            <strong>Tulis duniamu sendiri</strong>
            <small>Mulai dari sebuah ide</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => navigate('/library?tab=characters&create=1')}>
          <span className="quick-icon peach">
            <Sparkles size={19} />
          </span>
          <span>
            <strong>Ciptakan karakter</strong>
            <small>Beri imajinasi sebuah jiwa</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => navigate('/library?tab=stories&import=1')}>
          <span className="quick-icon blue">
            <BookOpen size={19} />
          </span>
          <span>
            <strong>Bawa ceritamu ke sini</strong>
            <small>Impor karakter & dunia</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
      </div>
      {active.length > 0 && (
        <section className="recent-home">
          <SectionTitle
            title="Ceritamu belum selesai"
            action={<TextLink onClick={() => navigate('/sessions')}>Semua sesi</TextLink>}
          />
          <div className="recent-row">
            {active.slice(0, 2).map((s) => (
              <button className="resume-card" onClick={() => navigate(`/chat/${s.id}`)} key={s.id}>
                <img src={safeImage(s.cover)} alt="" />
                <span>
                  <strong>{s.title}</strong>
                  <small>
                    <Clock3 size={12} />
                    {timeAgo(s.lastActivity)}
                    <span>·</span>
                    {s.completedRounds} putaran
                  </small>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="discover-section">
        <SectionTitle
          title="Satu langkah ke dunia lain"
          subtitle="Pilih sebuah cerita. Tentukan jalanmu sendiri."
          action={<TextLink onClick={() => navigate('/explore')}>Jelajahi semua</TextLink>}
        />
        <div className="story-grid">
          {stories
            .filter((s) => s.builtin)
            .slice(0, 3)
            .map((story) => (
              <StoryCard key={story.id} story={story} onOpen={setPreview} />
            ))}
        </div>
      </section>
      <section className="home-bottom-note">
        <div>
          <span className="note-orbit">
            <Orbit size={24} />
          </span>
          <p>
            <strong>Bukan sekadar percakapan.</strong> Sebuah dunia yang mengingat.
          </p>
        </div>
        <div className="home-principles">
          <span>
            <Brain size={14} />
            Memori berkelanjutan
          </span>
          <span>
            <ShieldCheck size={14} />
            Privat secara lokal
          </span>
          <button onClick={() => useApp.setState({ guideOpen: true })}>
            Kenali NeuNova
            <ArrowRight size={13} />
          </button>
        </div>
      </section>
      <footer className="home-footer">
        <span>BUILT FOR YOUR IMAGINATION</span>
        <span>
          NeuNova <span className="footer-star">✦</span> Local-first, always.
        </span>
      </footer>
      {preview && <StoryPreview story={preview} onClose={() => setPreview(undefined)} />}
    </div>
  );
}
