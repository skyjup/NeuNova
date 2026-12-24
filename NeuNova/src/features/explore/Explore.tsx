import { useState } from 'react';
import { Compass, Sparkles, BookOpen, Users, Download, Upload, ArrowUpRight } from 'lucide-react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import {
  PageHeading,
  SearchField,
  Badge,
  SectionTitle,
  Button,
  EmptyState,
} from '../../components/common/ui';
import { StoryCard } from '../../components/common/StoryCard';
import { StoryPreview } from '../../components/dialogs/StoryPreview';
import type { Story } from '../../types/domain';
import { navigate } from '../../app/router';
export default function Explore() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  const [genre, setGenre] = useState('Semua');
  const [tab, setTab] = useState('stories');
  const [preview, setPreview] = useState<Story>();
  const { data: stories } = useLiveQuery(() => repo.all('imported_assets'), [], []);
  const genres = ['Semua', ...new Set(stories.map((s) => s.data.genre))];
  const filtered = stories
    .filter(
      (s) =>
        (genre === 'Semua' || s.data.genre === genre) &&
        `${s.data.title} ${s.data.description} ${s.data.tags.join(' ')}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'recent' ? b.updatedAt.localeCompare(a.updatedAt) : a.data.title.localeCompare(b.data.title),
    );
  return (
    <div className="page">
      <PageHeading
        eyebrow="IKUTI RASA INGIN TAHUMU"
        title={
          <>
            Ada dunia di balik <span className="accent-text">setiap cerita.</span>
          </>
        }
        description="Temui karakter baru, tersesat di dunia lain, atau temukan inspirasi berikutnya."
      />
      <div className="explore-banner">
        <div className="explore-banner-icon">
          <Compass size={34} />
        </div>
        <div>
          <Badge>NEUNOVA ORIGINALS</Badge>
          <h2>Tidak ada jalan cerita yang sama.</h2>
          <p>Mulai dari dunia yang telah dirancang. Ke mana kisahnya pergi, kamu yang menentukan.</p>
        </div>
        <Sparkles size={42} />
      </div>
      <div className="toolbar">
        <div className="tabs">
          {[
            { id: 'stories', label: 'Cerita', icon: BookOpen },
            { id: 'characters', label: 'Karakter', icon: Users },
            { id: 'lore', label: 'Lore', icon: Sparkles },
            { id: 'community', label: 'Komunitas lokal', icon: Compass },
          ].map((t) => (
            <button key={t.id} className={tab === t.id ? 'selected' : ''} onClick={() => setTab(t.id)}>
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </div>
        {tab !== 'community' && (
          <SearchField value={search} onChange={setSearch} placeholder="Temukan inspirasi…" />
        )}
      </div>
      {tab === 'stories' && (
        <>
          <div className="toolbar">
            <div className="filter-pills">
              {genres.map((g) => (
                <button key={g} className={genre === g ? 'selected' : ''} onClick={() => setGenre(g)}>
                  {g}
                </button>
              ))}
            </div>
            <select aria-label="Urutkan jelajah" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Nama A–Z</option>
              <option value="recent">Terbaru</option>
            </select>
          </div>
          <div className="story-grid explore-grid">
            {filtered.map((s) => (
              <StoryCard key={s.id} story={s} onOpen={setPreview} />
            ))}
          </div>
          {!filtered.length && (
            <EmptyState
              title="Dunia itu belum ditemukan"
              description="Ganti kata kunci atau impor paket ceritamu sendiri."
            />
          )}
        </>
      )}
      {tab === 'characters' && (
        <>
          <SectionTitle
            title="Setiap karakter punya dunianya"
            subtitle="Kenali mereka sebelum ceritamu dimulai."
          />
          <div className="character-discovery">
            {stories
              .flatMap((s) => s.data.characters.map((c) => ({ character: c, story: s })))
              .filter(({ character: c }) =>
                `${c.name} ${c.personality}`.toLowerCase().includes(search.toLowerCase()),
              )
              .map(({ character: c, story: s }) => (
                <button
                  className="character-discovery-row"
                  key={`${s.id}-${c.name}`}
                  onClick={() => setPreview(s)}
                >
                  <span
                    className="character-avatar large"
                    style={{ '--character-color': c.color } as React.CSSProperties}
                  >
                    {c.name[0]}
                  </span>
                  <div>
                    <div className="eyebrow">{s.data.title}</div>
                    <h3>{c.name}</h3>
                    <p>{c.personality}</p>
                    <div className="tag-row">
                      {c.tags.map((t) => (
                        <Badge key={t}>{t}</Badge>
                      ))}
                    </div>
                  </div>
                  <ArrowUpRight size={19} />
                </button>
              ))}
          </div>
        </>
      )}
      {tab === 'lore' && (
        <div className="lore-discovery">
          {stories
            .flatMap((s) => s.data.lore.map((l) => ({ lore: l, story: s })))
            .filter(({ lore }) =>
              `${lore.title} ${lore.content}`.toLowerCase().includes(search.toLowerCase()),
            )
            .map(({ lore, story }) => (
              <button key={`${story.id}-${lore.title}`} onClick={() => setPreview(story)}>
                <BookOpen size={22} />
                <div>
                  <span className="eyebrow">
                    {story.data.title} · {lore.category}
                  </span>
                  <h3>{lore.title}</h3>
                  <p>{lore.content}</p>
                </div>
                <ArrowUpRight size={16} />
              </button>
            ))}
        </div>
      )}
      {tab === 'community' && (
        <div className="community-panel">
          <div className="eyebrow">BERBAGI, TANPA SERVER</div>
          <h2>
            Cerita bagus layak
            <br />
            menemukan pembaca baru.
          </h2>
          <p>
            NeuNova tidak memiliki jejaring sosial atau server komunitas. Ekspor karakter, lore, dan cerita
            sebagai paket lokal, lalu bagikan melalui aplikasi pilihanmu. Impor paket temanmu setelah melihat
            isinya.
          </p>
          <div className="inline-actions">
            <Button onClick={() => navigate('/library?import=1')}>
              <Upload size={16} />
              Impor paket
            </Button>
            <Button variant="secondary" onClick={() => navigate('/library')}>
              <Download size={16} />
              Kelola koleksi
            </Button>
          </div>
          <span className="small muted">Paket berversi · Validasi skema · Tanpa skrip · Tanpa kunci API</span>
        </div>
      )}
      {preview && <StoryPreview story={preview} onClose={() => setPreview(undefined)} />}
    </div>
  );
}
