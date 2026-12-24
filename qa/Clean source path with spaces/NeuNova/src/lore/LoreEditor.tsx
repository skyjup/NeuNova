import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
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
import { repo, putOp } from '../database/repositories/repository';
import { schemas, stamp, uid, type LoreEntry } from '../types/domain';
import { Button, IconButton, Field, Badge, EmptyState, useAction, ErrorNote } from '../components/common/ui';
import { saveLore, removeLore, duplicateLore } from './engine';
import { promptText, confirmAction, Modal } from '../components/dialogs/Modal';
import { exportPackage, makeLorePackage, readPackageFile } from '../import-export/packages';
import { useApp } from '../app/store';
import { redact } from '../core/security/redact';
function SectionEditor({
  entry,
  entries,
  categories,
  onDelete,
}: {
  entry: LoreEntry;
  entries: LoreEntry[];
  categories: string[];
  onDelete: () => void;
}) {
  const [value, setValue] = useState(entry);
  const [state, setState] = useState('Tersimpan');
  const [error, setError] = useState('');
  const [history, setHistory] = useState(false);
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [showFind, setShowFind] = useState(false);
  const { run } = useAction();
  const undo = useRef<LoreEntry[]>([]);
  const redo = useRef<LoreEntry[]>([]);
  const current = useRef(value);
  const saved = useRef(JSON.stringify(value));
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
  const count =
    entries.filter((e) => e.id !== entry.id).reduce((n, e) => n + e.content.length, 0) + value.content.length;
  const update = (patch: Partial<LoreEntry>) => {
    undo.current.push(current.current);
    if (undo.current.length > 60) undo.current.shift();
    redo.current = [];
    const next = { ...current.current, ...patch };
    current.current = next;
    dirty.current = true;
    setValue(next);
    setState('Menyimpan…');
  };
  const persist = async (next: LoreEntry) => {
    if (deleted.current || JSON.stringify(next) === saved.current) return;
    try {
      await saveLore(next, limit);
      saved.current = JSON.stringify(next);
      if (current.current === next) {
        dirty.current = false;
        setState('Tersimpan');
        setError('');
      }
    } catch (e) {
      setState('Belum tersimpan');
      setError(redact(e));
      useApp.getState().toast(`Lore belum tersimpan: ${redact(e)}`, 'error');
    }
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(() => void persistRef.current(value), 650);
    return () => clearTimeout(timer);
  }, [value]);
  useEffect(
    () => () => {
      if (dirty.current) void persistRef.current(current.current);
    },
    [],
  );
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
                    'Versi sebelumnya tetap ada dalam riwayat sesi.',
                    true,
                  )
                ) {
                  dirty.current = false;
                  deleted.current = true;
                  await removeLore(current.current);
                  onDelete();
                }
              })
            }
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      </div>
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
  const active = selected ? entries.find((e) => e.id === selected) : entries[0];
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
              const total = [...entries, ...lore].reduce((n, e) => n + e.content.length, 0);
              if (total > limit) throw new Error('Gabungan lore melebihi kapasitas sesi.');
              if (
                await confirmAction(
                  `Impor ${lore.length} bagian lore?`,
                  'Bagian ditambahkan sebagai salinan baru. Tidak ada lore lama yang ditimpa.',
                )
              )
                await repo.transaction(
                  lore.map((l) => putOp('lore_entries', { ...l, id: uid(), sessionId })),
                );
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
            onDelete={() => setSelected(undefined)}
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
        <Modal title="Bagian yang dihapus" onClose={() => setRecycle(false)}>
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
                        await saveLore(
                          schemas.lore_entries.parse({
                            ...stamp(),
                            id: v.entryId,
                            sessionId,
                            title: v.title,
                            category: v.category,
                            content: v.content,
                            mandatory: v.mandatory,
                            keywords: v.keywords,
                          }),
                          limit,
                        );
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
