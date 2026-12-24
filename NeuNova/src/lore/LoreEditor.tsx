import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Link2,
  AlertTriangle,
  Plus,
  Search,
  History,
  Undo2,
  Redo2,
  Download,
  Upload,
  Trash2,
  Check,
  Shield,
  Copy,
  X,
} from 'lucide-react';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { repo } from '../database/repositories/repository';
import { schemas, stamp, type LoreEntry } from '../types/domain';
import { Button, IconButton, Field, Badge, EmptyState, useAction, ErrorNote } from '../components/common/ui';
import {
  saveLore,
  removeLore,
  restoreLore,
  importLocalLore,
  duplicateLore,
  loreFields,
  loreLinkMembers,
  LoreConflictError,
} from './engine';
import { LoreLinks } from './LoreLinks';
import { promptText, confirmAction, Modal } from '../components/dialogs/Modal';
import { exportPackage, makeLorePackage, readPackageFile } from '../import-export/packages';
import { useApp } from '../app/store';
import { redact } from '../core/security/redact';
function SectionEditor({
  entry,
  entries,
  categories,
  onDelete,
  onSelect,
  removed,
}: {
  entry: LoreEntry;
  entries: LoreEntry[];
  categories: string[];
  onDelete: () => void;
  onSelect: (id: string) => void;
  removed: boolean;
}) {
  const [value, setValue] = useState(entry);
  const [state, setState] = useState('Tersimpan');
  const [error, setError] = useState('');
  const [history, setHistory] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [showFind, setShowFind] = useState(false);
  const { run } = useAction();
  const undo = useRef<LoreEntry[]>([]);
  const redo = useRef<LoreEntry[]>([]);
  const current = useRef(value);
  const base = useRef(entry);
  const blocked = useRef(false);
  const inFlight = useRef(false);
  const remote = useRef<LoreEntry | undefined>(undefined);
  const alive = useRef(true);
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  const dirty = useRef(false);
  const deleted = useRef(false);
  const globalLimit = useApp((s) => s.settings.engine.loreLimit);
  const { data: session } = useLiveQuery(
    () => repo.get('sessions', entry.sessionId),
    [entry.sessionId],
    undefined,
  );
  const limit = session?.engineOverrides?.loreLimit ?? globalLimit;
  const { data: versions } = useLiveQuery(
    () => repo.forSession('lore_versions', entry.sessionId),
    [entry.sessionId],
    [],
  );
  const { data: linked } = useLiveQuery(
    () => loreLinkMembers(entry.id, entry.sessionId),
    [entry.id, entry.sessionId],
    [],
  );
  const count =
    entries.filter((e) => e.id !== entry.id).reduce((n, e) => n + e.content.length, 0) + value.content.length;
  const install = (next: LoreEntry, resetUndo = false) => {
    base.current = next;
    current.current = next;
    dirty.current = false;
    blocked.current = false;
    if (resetUndo) {
      undo.current = [];
      redo.current = [];
    }
    if (alive.current) {
      setValue(next);
      setState('Tersimpan');
      setError('');
      setConflict(false);
    }
  };
  const reconcile = (next: LoreEntry) => {
    if (next.version <= base.current.version) return;
    if (dirty.current && JSON.stringify(loreFields(next)) !== JSON.stringify(loreFields(current.current))) {
      remote.current = next;
      blocked.current = true;
      if (alive.current) {
        setConflict(true);
        setState('Konflik revisi');
        setError('Ada revisi baru di tab atau percakapan tertaut. Drafmu tidak ditimpa dan belum disimpan.');
      }
    } else install(next, true);
  };
  useEffect(() => {
    if (inFlight.current) remote.current = entry;
    else reconcile(entry);
  }, [entry]);
  useEffect(() => {
    if (!removed || deleted.current) return;
    blocked.current = true;
    setConflict(true);
    setState('Bagian telah dihapus');
    setError('Bagian dihapus di tab lain. Simpan isian ini sebagai bagian baru jika masih diperlukan.');
  }, [removed]);
  const update = (patch: Partial<LoreEntry>) => {
    undo.current.push(current.current);
    if (undo.current.length > 60) undo.current.shift();
    redo.current = [];
    const next = { ...current.current, ...patch };
    current.current = next;
    dirty.current = true;
    setValue(next);
    setState(blocked.current ? 'Konflik revisi' : 'Menyimpan…');
  };
  const persist = (): Promise<LoreEntry> => {
    const job = tail.current
      .catch(() => undefined)
      .then(async () => {
        if (deleted.current || !dirty.current) return base.current;
        if (blocked.current)
          throw new LoreConflictError('Selesaikan konflik revisi terlebih dahulu.', remote.current);
        const snapshot = current.current;
        inFlight.current = true;
        try {
          const saved = await saveLore({ ...snapshot, version: base.current.version }, limit);
          base.current = saved;
          if (current.current === snapshot) install(saved);
          else {
            const pending = {
              ...current.current,
              version: saved.version,
              updatedAt: saved.updatedAt,
              linkId: saved.linkId,
            };
            current.current = pending;
            if (alive.current) {
              setValue(pending);
              setError('');
            }
          }
          return saved;
        } catch (e) {
          if (e instanceof LoreConflictError) {
            blocked.current = true;
            remote.current = e.latest;
            if (alive.current) setConflict(true);
          }
          if (alive.current) {
            setState('Belum tersimpan');
            setError(redact(e));
          }
          throw e;
        } finally {
          inFlight.current = false;
          const pending = remote.current;
          remote.current = undefined;
          if (pending) reconcile(pending);
        }
      });
    tail.current = job;
    return job;
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(() => {
    if (!dirty.current || conflict) return;
    const timer = setTimeout(
      () =>
        void persistRef
          .current()
          .catch((e) => useApp.getState().toast(`Lore belum tersimpan: ${redact(e)}`, 'error')),
      650,
    );
    return () => clearTimeout(timer);
  }, [value, conflict]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (dirty.current && !blocked.current && !deleted.current)
        void persistRef
          .current()
          .catch((e) => useApp.getState().toast(`Lore belum tersimpan: ${redact(e)}`, 'error'));
    };
  }, []);
  const undoRedo = (direction: 'undo' | 'redo') => {
    const from = direction === 'undo' ? undo.current : redo.current;
    const to = direction === 'undo' ? redo.current : undo.current;
    const next = from.pop();
    if (!next) return;
    to.push(current.current);
    current.current = next;
    dirty.current = true;
    setValue(next);
    setState('Menyimpan…');
  };
  return (
    <div className="lore-edit-section">
      <div className="lore-edit-tools">
        <span className={error ? 'danger-text small' : 'save-indicator'}>
          <Check size={13} />
          {state}
        </span>
        <div>
          <IconButton label="Urungkan" disabled={!undo.current.length} onClick={() => undoRedo('undo')}>
            <Undo2 size={15} />
          </IconButton>
          <IconButton label="Ulangi" disabled={!redo.current.length} onClick={() => undoRedo('redo')}>
            <Redo2 size={15} />
          </IconButton>
          <IconButton label="Cari dan ganti" onClick={() => setShowFind(!showFind)}>
            <Search size={15} />
          </IconButton>
          <IconButton label="Riwayat versi lore" onClick={() => setHistory(true)}>
            <History size={15} />
          </IconButton>
          <IconButton
            label="Hapus bagian lore"
            onClick={() =>
              void run(async () => {
                if (
                  await confirmAction(
                    'Hapus bagian lore?',
                    'Versi terbaru tetap ada dalam riwayat sesi. Jika tertaut, bagian di percakapan lain tidak ikut dihapus.',
                    true,
                  )
                ) {
                  await persistRef.current();
                  await removeLore(current.current);
                  dirty.current = false;
                  deleted.current = true;
                  onDelete();
                }
              })
            }
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      </div>
      <div className="lore-linkbar">
        <span>
          {linked.length > 1 ? <Link2 size={15} /> : <Shield size={15} />}
          {linked.length > 1
            ? `Lore tertaut · ${linked.length} percakapan`
            : 'Lore lokal · hanya percakapan ini'}
        </span>
        <Button
          variant="ghost"
          disabled={conflict}
          onClick={() =>
            void run(async () => {
              await persistRef.current();
              setLinksOpen(true);
            })
          }
        >
          <Link2 size={14} />
          {linked.length > 1 ? 'Kelola tautan' : 'Tautkan lore'}
        </Button>
      </div>
      {linked.length > 1 && (
        <p className="small muted lore-link-impact">
          Perubahan bagian ini tersinkron ke:{' '}
          {linked
            .filter((p) => p.entry.sessionId !== entry.sessionId)
            .map((p) => p.session.title)
            .join(', ')}
          . Memori tetap terpisah.
        </p>
      )}
      {conflict && (
        <div className="lore-conflict" role="alert">
          <strong>
            <AlertTriangle size={16} />
            Draf belum disimpan karena revisi berubah
          </strong>
          <p>
            Jangan tutup editor sebelum menyimpan draf sebagai bagian baru atau memilih revisi terbaru. Tidak
            ada versi yang ditimpa otomatis.
          </p>
          <div className="inline-actions">
            <Button
              variant="secondary"
              onClick={() =>
                void run(async () => {
                  if (
                    !(await confirmAction(
                      'Muat revisi terbaru?',
                      'Isian draf ini akan diganti. Pilih Simpan draf sebagai bagian baru jika ingin mempertahankannya.',
                    ))
                  )
                    return;
                  const latest = await repo.get('lore_entries', entry.id, entry.sessionId);
                  if (!latest)
                    throw new Error(
                      'Bagian sudah dihapus. Simpan draf sebagai bagian baru untuk mempertahankannya.',
                    );
                  install(latest, true);
                })
              }
            >
              Muat revisi terbaru
            </Button>
            <Button
              onClick={() =>
                void run(async () => {
                  const copy = await saveLore(
                    schemas.lore_entries.parse({
                      ...stamp(),
                      sessionId: entry.sessionId,
                      ...loreFields(current.current),
                      title: `${current.current.title.slice(0, 150)} · draf`,
                    }),
                    limit,
                  );
                  dirty.current = false;
                  blocked.current = false;
                  onSelect(copy.id);
                }, 'Draf disimpan sebagai lore lokal baru; revisi sebelumnya tidak diubah.')
              }
            >
              Simpan draf sebagai bagian baru
            </Button>
          </div>
        </div>
      )}
      <input
        className="lore-title-input"
        aria-label="Judul bagian lore"
        value={value.title}
        maxLength={160}
        onChange={(e) => update({ title: e.target.value })}
      />
      <div className="lore-entry-options">
        <select
          aria-label="Kategori lore"
          value={value.category}
          onChange={(e) => update({ category: e.target.value })}
        >
          {[...new Set([...categories, value.category])].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="checkbox-label small">
          <input
            type="checkbox"
            checked={value.mandatory}
            onChange={(e) => update({ mandatory: e.target.checked })}
          />
          <Shield size={13} />
          Selalu sertakan
        </label>
      </div>
      {showFind && (
        <div className="find-replace">
          <input
            aria-label="Cari teks lore"
            placeholder="Cari teks…"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <input
            aria-label="Ganti teks lore"
            placeholder="Ganti dengan…"
            value={replace}
            onChange={(e) => setReplace(e.target.value)}
          />
          <Button
            variant="secondary"
            disabled={!find || !value.content.includes(find)}
            onClick={() => update({ content: value.content.split(find).join(replace) })}
          >
            Ganti semua ({find ? value.content.split(find).length - 1 : 0})
          </Button>
        </div>
      )}
      <textarea
        className="lore-content-input"
        aria-label="Isi lore"
        value={value.content}
        placeholder="Tuliskan pengetahuan dunia, aturan, atau detail yang perlu diingat narator…"
        onChange={(e) => update({ content: e.target.value })}
      />
      <Field
        label="Kata kunci pengambilan konteks"
        hint="Pisahkan koma. Aturan wajib tetap dibawa meski tidak ada kecocokan."
      >
        <input
          value={value.keywords.join(', ')}
          onChange={(e) => update({ keywords: e.target.value.split(',').map((s) => s.trim()) })}
        />
      </Field>
      <div className="lore-capacity">
        <span>
          {count.toLocaleString('id-ID')} / {limit.toLocaleString('id-ID')} karakter
        </span>
        <span className={count > limit ? 'danger-text' : ''}>
          {Math.max(0, limit - count).toLocaleString('id-ID')} tersisa
        </span>
        <div className="capacity-track">
          <span style={{ width: `${Math.min(100, (count / limit) * 100)}%` }} />
        </div>
      </div>
      <ErrorNote error={error} />
      {linksOpen && <LoreLinks entry={value} onClose={() => setLinksOpen(false)} />}
      {history && (
        <Modal
          title="Jejak perubahan lore"
          subtitle="Memulihkan versi membuat revisi baru, bukan menghapus jejak lama."
          onClose={() => setHistory(false)}
        >
          <div className="modal-body version-list">
            {versions
              .filter((v) => v.entryId === entry.id)
              .sort((a, b) => b.version - a.version)
              .map((v) => (
                <article key={v.id}>
                  <Badge>Versi {v.version}</Badge>
                  <span className="small muted">{new Date(v.createdAt).toLocaleString('id-ID')}</span>
                  <h4>{v.title}</h4>
                  <pre>{v.content}</pre>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      update({
                        content: v.content,
                        title: v.title,
                        category: v.category,
                        mandatory: v.mandatory,
                        keywords: v.keywords,
                      });
                      setHistory(false);
                    }}
                  >
                    <History size={15} />
                    Pulihkan versi ini
                  </Button>
                </article>
              ))}
            {!versions.some((v) => v.entryId === entry.id) && (
              <EmptyState
                compact
                title="Belum ada revisi sebelumnya"
                description="Perubahan yang disimpan berikutnya akan mencatat versi awal di sini."
              />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
export function LoreEditor({ sessionId, compact = false }: { sessionId: string; compact?: boolean }) {
  const { data: entries } = useLiveQuery(() => repo.forSession('lore_entries', sessionId), [sessionId], []);
  const { data: categories } = useLiveQuery(
    () => repo.forSession('lore_categories', sessionId),
    [sessionId],
    [],
  );
  const [selected, setSelected] = useState<string>();
  const [search, setSearch] = useState('');
  const { run } = useAction();
  const [recycle, setRecycle] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { data: versions } = useLiveQuery(() => repo.forSession('lore_versions', sessionId), [sessionId], []);
  const lastActive = useRef<LoreEntry | undefined>(undefined);
  const found = selected ? entries.find((e) => e.id === selected) : entries[0];
  if (found) lastActive.current = found;
  const active = found ?? (!selected || lastActive.current?.id === selected ? lastActive.current : undefined);
  const duplicates = duplicateLore(entries);
  const filtered = entries.filter((e) =>
    `${e.title} ${e.category} ${e.content}`.toLowerCase().includes(search.toLowerCase()),
  );
  const globalLimit = useApp((s) => s.settings.engine.loreLimit);
  const { data: session } = useLiveQuery(() => repo.get('sessions', sessionId), [sessionId], undefined);
  const limit = session?.engineOverrides?.loreLimit ?? globalLimit;
  return (
    <div className={`lore-workspace ${compact ? 'compact-workspace' : ''}`}>
      <div className="lore-toolbar">
        <h3>
          <BookOpen size={18} />
          Lore dunia <span>{entries.length} bagian</span>
        </h3>
        <div className="inline-actions">
          <IconButton label="Impor bagian lore" onClick={() => input.current?.click()}>
            <Upload size={16} />
          </IconButton>
          <IconButton
            label="Ekspor lore"
            onClick={() => void run(async () => exportPackage(await makeLorePackage(sessionId)))}
          >
            <Download size={16} />
          </IconButton>
          <IconButton label="Bagian lore terhapus" onClick={() => setRecycle(true)}>
            <History size={16} />
          </IconButton>
          <Button
            variant="secondary"
            onClick={() =>
              void run(async () => {
                const title = await promptText('Bagian lore baru', 'Judul');
                if (!title) return;
                const entry = schemas.lore_entries.parse({
                  ...stamp(),
                  sessionId,
                  title,
                  category: 'World Setting',
                  content: '',
                });
                setSelected(entry.id);
                await saveLore(entry, limit);
              })
            }
          >
            <Plus size={15} />
            {!compact && 'Bagian baru'}
          </Button>
        </div>
      </div>
      <input
        type="file"
        hidden
        ref={input}
        accept=".json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file)
            void run(async () => {
              const pack = await readPackageFile(file);
              const lore =
                pack.records.lore_entries ??
                pack.records.imported_assets?.flatMap((s) =>
                  s.data.lore.map((l) => ({ ...stamp(), ...l, sessionId })),
                ) ??
                [];
              if (!lore.length) throw new Error('Paket tidak berisi lore.');
              if (
                await confirmAction(
                  `Impor ${lore.length} bagian lore?`,
                  'Bagian ditambahkan sebagai salinan baru. Tidak ada lore lama yang ditimpa.',
                )
              )
                await importLocalLore(lore, sessionId, limit);
            }, 'Lore berhasil diimpor.');
        }}
      />
      {duplicates.length > 0 && (
        <p className="warning-note small">
          <Copy size={14} />
          {duplicates.length} bagian berisi teks duplikat. Retrieval menghindari pengulangan.
        </p>
      )}
      <div className="lore-layout">
        <aside className="lore-sections">
          <div className="search-field">
            <Search size={14} />
            <input
              aria-label="Cari bagian lore"
              placeholder="Cari bagian…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <IconButton label="Hapus pencarian" onClick={() => setSearch('')}>
                <X size={12} />
              </IconButton>
            )}
          </div>
          {filtered.map((e) => (
            <button
              key={e.id}
              className={active?.id === e.id ? 'selected' : ''}
              onClick={() => setSelected(e.id)}
            >
              <span>
                {e.mandatory ? <Shield size={14} /> : <BookOpen size={14} />}
                <strong>{e.title || 'Tanpa judul'}</strong>
              </span>
              <small>{e.category}</small>
            </button>
          ))}
          <button
            className="add-category"
            onClick={() =>
              void run(async () => {
                const name = await promptText('Kategori baru', 'Nama kategori', '', 80);
                if (name)
                  await repo.put('lore_categories', {
                    ...stamp(),
                    sessionId,
                    name,
                    order: categories.length,
                  });
              })
            }
          >
            <Plus size={13} />
            Kategori baru
          </button>
        </aside>
        {active ? (
          <SectionEditor
            key={active.id}
            entry={active}
            entries={entries}
            categories={categories.map((c) => c.name)}
            onDelete={() => {
              lastActive.current = undefined;
              setSelected(undefined);
            }}
            onSelect={setSelected}
            removed={!entries.some((e) => e.id === active.id)}
          />
        ) : (
          <EmptyState
            compact
            icon={<BookOpen size={25} />}
            title="Fondasi sebuah dunia"
            description="Tuliskan aturan, sejarah, dan lokasi. Hanya bagian yang relevan diambil ke konteks."
          />
        )}
      </div>
      {recycle && (
        <Modal
          title="Bagian yang dihapus"
          subtitle="Pemulihan membuat bagian lokal; tautan lama tidak diaktifkan otomatis."
          onClose={() => setRecycle(false)}
        >
          <div className="modal-body">
            {versions
              .filter((v) => v.reason === 'Sebelum penghapusan' && !entries.some((e) => e.id === v.entryId))
              .map((v) => (
                <article className="recycle-entry" key={v.id}>
                  <h3>{v.title}</h3>
                  <p className="small muted">{v.content.slice(0, 200)}</p>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void run(async () => {
                        await restoreLore(v.id, sessionId, limit);
                        setRecycle(false);
                      }, 'Bagian lore dipulihkan.')
                    }
                  >
                    Pulihkan
                  </Button>
                </article>
              ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
