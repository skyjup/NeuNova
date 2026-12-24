import { useState } from 'react';
import {
  Plus,
  Upload,
  Users,
  BookOpen,
  ScrollText,
  Download,
  Copy,
  Pencil,
  Trash2,
  FolderHeart,
  ArrowUpRight,
} from 'lucide-react';
import { useRoute, navigate } from '../../app/router';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import {
  Button,
  PageHeading,
  SearchField,
  EmptyState,
  Badge,
  IconButton,
  useAction,
} from '../../components/common/ui';
import { CharacterEditor } from '../../characters/CharacterEditor';
import { StoryEditor } from './StoryEditor';
import { StoryPreview } from '../../components/dialogs/StoryPreview';
import { ImportDialog } from '../../components/dialogs/ImportDialog';
import { confirmAction } from '../../components/dialogs/Modal';
import { exportPackage, makeAssetPackage, safeImage } from '../../import-export/packages';
import { stamp, type Character, type Story } from '../../types/domain';
export default function Library() {
  const { params } = useRoute();
  const [tab, setTab] = useState(params.get('tab') ?? 'characters');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [character, setCharacter] = useState<Character | 'new' | undefined>(
    params.has('create') ? 'new' : undefined,
  );
  const [storyEditor, setStoryEditor] = useState<Story | 'new'>();
  const [preview, setPreview] = useState<Story>();
  const [importing, setImporting] = useState(params.has('import'));
  const { run } = useAction();
  const { data: characters } = useLiveQuery(() => repo.all('characters'), [], []);
  const { data: stories } = useLiveQuery(() => repo.all('imported_assets'), [], []);
  const switchTab = (next: string) => {
    setTab(next);
    navigate(`/library?tab=${next}`);
  };
  const chars = characters
    .filter((c) => `${c.name} ${c.tags.join(' ')}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt),
    );
  const packages = stories
    .filter(
      (s) =>
        (tab === 'lore' ? s.kind === 'lore' : s.kind !== 'lore') &&
        `${s.data.title} ${s.data.author}`.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'name' ? a.data.title.localeCompare(b.data.title) : b.updatedAt.localeCompare(a.updatedAt),
    );
  return (
    <div className="page">
      <PageHeading
        eyebrow="ARSIP IMAJINASIMU"
        title="Koleksi pribadi"
        description="Karakter, cerita, dan pengetahuan dunia. Siap dihidupkan kapan saja."
        actions={
          <>
            <Button variant="secondary" onClick={() => setImporting(true)}>
              <Upload size={16} />
              Impor paket
            </Button>
            <Button onClick={() => (tab === 'characters' ? setCharacter('new') : setStoryEditor('new'))}>
              <Plus size={17} />
              {tab === 'characters' ? 'Karakter baru' : tab === 'lore' ? 'Lore baru' : 'Cerita baru'}
            </Button>
          </>
        }
      />
      <div className="toolbar">
        <div className="tabs">
          {[
            { id: 'characters', label: 'Karakter', icon: Users, count: characters.length },
            {
              id: 'stories',
              label: 'Cerita',
              icon: BookOpen,
              count: stories.filter((s) => s.kind === 'story').length,
            },
            {
              id: 'lore',
              label: 'Lore',
              icon: ScrollText,
              count: stories.filter((s) => s.kind === 'lore').length,
            },
          ].map((t) => (
            <button key={t.id} className={tab === t.id ? 'selected' : ''} onClick={() => switchTab(t.id)}>
              <t.icon size={16} />
              {t.label}
              <span>{t.count}</span>
            </button>
          ))}
        </div>
        <div className="toolbar-right">
          <SearchField value={search} onChange={setSearch} placeholder="Cari dalam koleksi…" />
          <select aria-label="Urutkan koleksi" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recent">Terbaru</option>
            <option value="name">Nama A–Z</option>
          </select>
        </div>
      </div>
      {tab === 'characters' ? (
        chars.length ? (
          <div className="library-characters">
            {chars.map((c) => (
              <article className="library-character" key={c.id}>
                <div className="character-library-header">
                  <span
                    className="character-avatar large"
                    style={{ '--character-color': c.color } as React.CSSProperties}
                  >
                    {c.name[0]}
                  </span>
                  <div>
                    <h3>{c.name}</h3>
                    <span className="small muted">{c.occupation || c.alias || 'Karakter original'}</span>
                  </div>
                  <IconButton label={`Sunting ${c.name}`} onClick={() => setCharacter(c)}>
                    <Pencil size={16} />
                  </IconButton>
                </div>
                <p>{c.personality || 'Kepribadiannya menunggu untuk kamu tulis.'}</p>
                <div className="tag-row">
                  {c.tags.map((t) => (
                    <Badge key={t}>{t}</Badge>
                  ))}
                </div>
                <div className="library-item-actions">
                  <Button variant="ghost" onClick={() => setCharacter(c)}>
                    Kenali karakter
                    <ArrowUpRight size={15} />
                  </Button>
                  <IconButton
                    label={`Ekspor ${c.name}`}
                    onClick={() => void run(() => exportPackage(makeAssetPackage('characters', [c])))}
                  >
                    <Download size={16} />
                  </IconButton>
                  <IconButton
                    label={`Duplikat ${c.name}`}
                    onClick={() =>
                      void run(
                        () =>
                          repo.put('characters', {
                            ...c,
                            ...stamp(),
                            name: `${c.name} · salinan`.slice(0, 80),
                          }),
                        'Karakter diduplikat.',
                      )
                    }
                  >
                    <Copy size={15} />
                  </IconButton>
                  <IconButton
                    label={`Hapus ${c.name}`}
                    onClick={() =>
                      void run(async () => {
                        if (
                          await confirmAction(
                            'Hapus karakter?',
                            'Salinan karakter di sesi lain tidak ikut dihapus.',
                            true,
                          )
                        )
                          await repo.remove('characters', c.id);
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Users size={29} />}
            title="Seseorang yang belum pernah ada"
            description="Buat karakter dengan kisah, tujuan, dan kontradiksinya sendiri. Atau impor karakter dari sebuah paket."
            action={
              <Button onClick={() => setCharacter('new')}>
                <Plus size={16} />
                Ciptakan karakter
              </Button>
            }
          />
        )
      ) : packages.length ? (
        <div className="package-list">
          {packages.map((s) => (
            <article className="package-row" key={s.id}>
              <button onClick={() => setPreview(s)}>
                <img src={safeImage(s.data.cover)} alt="" />
              </button>
              <div>
                <div className="tag-row">
                  <Badge>{s.data.genre}</Badge>
                  {s.builtin && <Badge tone="violet">Originals</Badge>}
                  <span className="small muted">v{s.data.version}</span>
                </div>
                <h3>{s.data.title}</h3>
                <p>{s.data.description}</p>
                <span className="small muted">
                  {s.data.author} · {s.data.characters.length} karakter · {s.data.lore.length} bagian lore
                </span>
              </div>
              <div className="package-actions">
                <IconButton label={`Pratinjau ${s.data.title}`} onClick={() => setPreview(s)}>
                  <ArrowUpRight size={18} />
                </IconButton>
                <IconButton label={`Sunting ${s.data.title}`} onClick={() => setStoryEditor(s)}>
                  <Pencil size={16} />
                </IconButton>
                <IconButton
                  label={`Ekspor ${s.data.title}`}
                  onClick={() => void run(() => exportPackage(makeAssetPackage('imported_assets', [s])))}
                >
                  <Download size={16} />
                </IconButton>
                <IconButton
                  label={`Duplikat ${s.data.title}`}
                  onClick={() =>
                    void run(
                      () =>
                        repo.put('imported_assets', {
                          ...s,
                          ...stamp(),
                          builtin: false,
                          data: { ...s.data, title: `${s.data.title.slice(0, 108)} · salinan` },
                        }),
                      'Paket diduplikat.',
                    )
                  }
                >
                  <Copy size={16} />
                </IconButton>
                <IconButton
                  label={`Hapus ${s.data.title}`}
                  onClick={() =>
                    void run(async () => {
                      if (
                        await confirmAction(
                          'Hapus paket?',
                          'Paket di koleksi dihapus. Sesi yang telah dibuat tidak berubah.',
                          true,
                        )
                      )
                        await repo.remove('imported_assets', s.id);
                    })
                  }
                >
                  <Trash2 size={16} />
                </IconButton>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderHeart size={28} />}
          title="Sebuah tempat untuk dunia-duniamu"
          description="Simpan lore atau cerita sebagai paket yang bisa dipakai kembali dan dibagikan."
          action={
            <Button onClick={() => setStoryEditor('new')}>
              <Plus size={16} />
              Buat paket
            </Button>
          }
        />
      )}
      <div className="library-footnote">
        <BookOpen size={16} />
        <span>
          Paket adalah template. Setiap sesi yang dibuat mendapat salinannya sendiri—bukan data bersama.
        </span>
      </div>
      {character && (
        <CharacterEditor
          character={character === 'new' ? undefined : character}
          onClose={() => setCharacter(undefined)}
        />
      )}{' '}
      {storyEditor && (
        <StoryEditor
          key={storyEditor === 'new' ? 'new' : storyEditor.id}
          story={storyEditor === 'new' ? undefined : storyEditor}
          kind={tab === 'lore' ? 'lore' : 'story'}
          onClose={() => setStoryEditor(undefined)}
        />
      )}{' '}
      {preview && <StoryPreview story={preview} onClose={() => setPreview(undefined)} />}{' '}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </div>
  );
}
