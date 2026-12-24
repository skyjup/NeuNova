import { useState } from 'react';
import {
  Plus,
  MessagesSquare,
  MoreHorizontal,
  ArrowUpRight,
  Clock3,
  Copy,
  Archive,
  Trash2,
  Download,
  Pencil,
  ArchiveRestore,
} from 'lucide-react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import {
  Button,
  PageHeading,
  SearchField,
  EmptyState,
  Badge,
  IconButton,
  timeAgo,
  useAction,
  Field,
} from '../../components/common/ui';
import { useApp } from '../../app/store';
import { navigate } from '../../app/router';
import { safeImage, exportPackage, makeSessionPackage } from '../../import-export/packages';
import { confirmAction, Modal, promptText } from '../../components/dialogs/Modal';
import { deleteSession, duplicateSession, updateSession, type DuplicateMode } from '../../sessions/service';
import type { Session } from '../../types/domain';
export default function Sessions() {
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const [sort, setSort] = useState('recent');
  const [menu, setMenu] = useState<string>();
  const [duplicate, setDuplicate] = useState<Session>();
  const [mode, setMode] = useState<DuplicateMode>('all');
  const { run, busy } = useAction();
  const results = sessions
    .filter(
      (s) =>
        s.status === filter &&
        `${s.title} ${s.description} ${s.genre}`.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'name' ? a.title.localeCompare(b.title) : b.lastActivity.localeCompare(a.lastActivity),
    );
  return (
    <div className="page">
      <PageHeading
        eyebrow="DUNIA YANG KAMU BANGUN"
        title="Sesi cerita"
        description="Setiap percakapan punya dunianya sendiri. Lanjutkan dari tempatmu berhenti."
        actions={
          <Button onClick={() => useApp.setState({ newSession: true })}>
            <Plus size={17} />
            Cerita baru
          </Button>
        }
      />
      <div className="toolbar">
        <div className="tabs">
          <button className={filter === 'active' ? 'selected' : ''} onClick={() => setFilter('active')}>
            Aktif <span>{sessions.filter((s) => s.status === 'active').length}</span>
          </button>
          <button className={filter === 'archived' ? 'selected' : ''} onClick={() => setFilter('archived')}>
            Arsip <span>{sessions.filter((s) => s.status === 'archived').length}</span>
          </button>
        </div>
        <div className="toolbar-right">
          <SearchField value={search} onChange={setSearch} placeholder="Cari ceritamu…" />
          <select aria-label="Urutkan sesi" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recent">Terakhir dibuka</option>
            <option value="name">Nama A–Z</option>
          </select>
        </div>
      </div>
      {results.length ? (
        <div className="session-list">
          {results.map((s) => (
            <article className="session-row" key={s.id}>
              <button className="session-cover" onClick={() => navigate(`/chat/${s.id}`)}>
                <img src={safeImage(s.cover)} alt="" />
              </button>
              <button className="session-summary" onClick={() => navigate(`/chat/${s.id}`)}>
                <div>
                  <Badge>{s.genre}</Badge>
                  {s.parentId && <Badge>Cabang cerita</Badge>}
                </div>
                <h3>{s.title}</h3>
                <p>{s.description || 'Cerita ini menunggu untuk menemukan bentuknya.'}</p>
                <div className="session-metadata">
                  <span>
                    <Clock3 size={13} />
                    {timeAgo(s.lastActivity)}
                  </span>
                  <span>{s.completedRounds} putaran</span>
                  <span>{s.characterIds.length} karakter</span>
                </div>
              </button>
              <div className="session-actions">
                <IconButton
                  label={`Opsi ${s.title}`}
                  onClick={() => setMenu(menu === s.id ? undefined : s.id)}
                >
                  <MoreHorizontal size={20} />
                </IconButton>
                <Button variant="ghost" onClick={() => navigate(`/chat/${s.id}`)}>
                  Lanjutkan
                  <ArrowUpRight size={17} />
                </Button>
                {menu === s.id && (
                  <>
                    <div className="menu-scrim" onClick={() => setMenu(undefined)} />
                    <div className="dropdown-menu">
                      <button
                        onClick={() =>
                          void run(async () => {
                            setMenu(undefined);
                            const title = await promptText('Ubah judul cerita', 'Judul', s.title);
                            if (title) await updateSession(s.id, { title });
                          })
                        }
                      >
                        <Pencil size={15} />
                        Ubah judul
                      </button>
                      <button
                        onClick={() => {
                          setDuplicate(s);
                          setMenu(undefined);
                        }}
                      >
                        <Copy size={15} />
                        Duplikat sesi
                      </button>
                      <button
                        onClick={() =>
                          void run(async () => {
                            setMenu(undefined);
                            await exportPackage(await makeSessionPackage(s.id));
                          }, 'Sesi diekspor tanpa kunci API.')
                        }
                      >
                        <Download size={15} />
                        Ekspor sesi
                      </button>
                      <button
                        onClick={() =>
                          void run(async () => {
                            setMenu(undefined);
                            await updateSession(s.id, {
                              status: s.status === 'active' ? 'archived' : 'active',
                            });
                          })
                        }
                      >
                        {s.status === 'active' ? <Archive size={15} /> : <ArchiveRestore size={15} />}{' '}
                        {s.status === 'active' ? 'Arsipkan' : 'Pulihkan'}
                      </button>
                      <button
                        className="danger-text"
                        onClick={() =>
                          void run(async () => {
                            setMenu(undefined);
                            if (useApp.getState().generating[s.id])
                              throw new Error('Hentikan generasi terlebih dahulu.');
                            if (
                              await confirmAction(
                                'Hapus cerita ini?',
                                `Semua pesan, lore, dan memori “${s.title}” akan dihapus dari perangkat. Ekspor salinan jika diperlukan.`,
                                true,
                              )
                            )
                              await deleteSession(s.id);
                          })
                        }
                      >
                        <Trash2 size={15} />
                        Hapus sesi
                      </button>
                    </div>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={filter === 'archived' ? <Archive size={28} /> : <MessagesSquare size={28} />}
          title={
            search
              ? 'Belum menemukan cerita itu'
              : filter === 'archived'
                ? 'Arsipmu masih kosong'
                : 'Cerita pertamamu dimulai di sini'
          }
          description={
            search
              ? 'Coba kata kunci lain atau periksa sesi yang diarsipkan.'
              : 'Mulai dengan sebuah dunia pilihan atau ciptakan semestamu dari kanvas kosong.'
          }
          action={
            !search && filter === 'active' ? (
              <Button onClick={() => useApp.setState({ newSession: true })}>
                <Plus size={16} />
                Mulai sebuah cerita
              </Button>
            ) : undefined
          }
        />
      )}
      {duplicate && (
        <Modal
          size="small"
          title="Cabangkan duniamu"
          subtitle="Salinan memiliki ID dan data yang sepenuhnya terpisah."
          onClose={() => setDuplicate(undefined)}
        >
          <div className="modal-body">
            <Field label="Apa yang ingin disalin?">
              <select value={mode} onChange={(e) => setMode(e.target.value as DuplicateMode)}>
                <option value="all">Semua isi sesi</option>
                <option value="lore">Lore saja</option>
                <option value="configuration">Karakter & konfigurasi</option>
                <option value="no-history">Tanpa riwayat percakapan</option>
                <option value="no-memories">Tanpa memori</option>
              </select>
            </Field>
          </div>
          <div className="modal-footer">
            <Button variant="ghost" onClick={() => setDuplicate(undefined)}>
              Batal
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const next = await duplicateSession(duplicate.id, mode);
                  setDuplicate(undefined);
                  navigate(`/chat/${next.id}`);
                })
              }
            >
              <Copy size={16} />
              Buat salinan
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
