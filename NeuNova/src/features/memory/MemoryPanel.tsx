import { useState } from 'react';
import {
  Brain,
  Clock3,
  Plus,
  History,
  Pencil,
  LockKeyhole,
  Archive,
  RotateCcw,
  Search,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import {
  Button,
  Badge,
  EmptyState,
  Field,
  SearchField,
  useAction,
  timeAgo,
} from '../../components/common/ui';
import { Modal, confirmAction } from '../../components/dialogs/Modal';
import { editMemory, restoreMemory } from '../../memory/engine';
import { schemas, stamp, type Memory } from '../../types/domain';
import { useApp } from '../../app/store';
function MemoryEditor({
  sessionId,
  layer,
  memory,
  onClose,
}: {
  sessionId: string;
  layer: 'long' | 'short';
  memory?: Memory;
  onClose: () => void;
}) {
  const [value, setValue] = useState<Memory>(
    () =>
      memory ??
      schemas.long_memories.parse({
        ...stamp(),
        sessionId,
        layer,
        content: '',
        sourceType: 'player',
        confidence: 1,
      }),
  );
  const { run, busy } = useAction();
  return (
    <Modal
      title={memory ? 'Sunting sebuah memori' : 'Apa yang perlu diingat?'}
      subtitle="Simpan hal yang benar-benar telah ditetapkan dalam cerita."
      onClose={onClose}
    >
      <div className="modal-body">
        <Field label="Isi memori">
          <textarea
            autoFocus
            rows={6}
            maxLength={3000}
            value={value.content}
            onChange={(e) => setValue({ ...value, content: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Kategori">
            <input
              maxLength={80}
              value={value.category}
              onChange={(e) => setValue({ ...value, category: e.target.value })}
            />
          </Field>
          <Field label="Jenis sumber">
            <select
              value={value.sourceType}
              onChange={(e) => setValue({ ...value, sourceType: e.target.value as Memory['sourceType'] })}
            >
              <option value="player">Pernyataan pemain</option>
              <option value="confirmed">Fakta terkonfirmasi</option>
              <option value="belief">Kepercayaan karakter</option>
              <option value="observation">Observasi sementara</option>
              <option value="interpretation">Interpretasi AI</option>
            </select>
          </Field>
          <Field label={`Tingkat keyakinan · ${Math.round(value.confidence * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={value.confidence}
              onChange={(e) =>
                setValue({
                  ...value,
                  confidence: +e.target.value,
                  status: +e.target.value < 0.65 ? 'uncertain' : 'active',
                })
              }
            />
          </Field>
          <Field
            label="Status"
            hint={
              layer === 'short'
                ? 'Memori kedaluwarsa yang diaktifkan kembali mendapat masa berlaku 7 hari.'
                : undefined
            }
          >
            <select
              value={value.status}
              onChange={(e) => setValue({ ...value, status: e.target.value as Memory['status'] })}
            >
              <option value="active">Aktif</option>
              <option value="uncertain">Belum pasti</option>
              <option value="archived">Diarsipkan</option>
            </select>
          </Field>
        </div>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={value.protected}
            onChange={(e) => setValue({ ...value, protected: e.target.checked })}
          />
          <span>Lindungi dari perubahan AI otomatis</span>
        </label>
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={busy || !value.content.trim()}
          onClick={() =>
            void run(async () => {
              await editMemory(
                value,
                memory ? 'Penyuntingan manual oleh pengguna.' : 'Ditambahkan manual oleh pengguna.',
              );
              onClose();
            }, 'Memori disimpan beserta riwayatnya.')
          }
        >
          <Check size={16} />
          Simpan memori
        </Button>
      </div>
    </Modal>
  );
}
export function MemoryPanel({ sessionId, compact = false }: { sessionId: string; compact?: boolean }) {
  const [tab, setTab] = useState<'long' | 'short' | 'history'>('long');
  const [search, setSearch] = useState('');
  const [archive, setArchive] = useState(false);
  const [editor, setEditor] = useState<Memory | 'new'>();
  const { run } = useAction();
  const globalEngine = useApp((s) => s.settings.engine);
  const { data: session } = useLiveQuery(() => repo.get('sessions', sessionId), [sessionId], undefined);
  const engine = { ...globalEngine, ...session?.engineOverrides };
  const { data: long } = useLiveQuery(() => repo.forSession('long_memories', sessionId), [sessionId], []);
  const { data: short } = useLiveQuery(() => repo.forSession('short_memories', sessionId), [sessionId], []);
  const { data: history } = useLiveQuery(
    () => repo.forSession('memory_versions', sessionId),
    [sessionId],
    [],
  );
  const list = (tab === 'long' ? long : short)
    .filter((m) => archive || m.status !== 'archived')
    .filter((m) => `${m.content} ${m.category}`.toLowerCase().includes(search.toLowerCase()));
  const activeLong = long.filter((m) => m.status !== 'archived').length;
  const activeShort = short.filter((m) => m.status !== 'archived').length;
  return (
    <div className={`memory-workspace ${compact ? 'compact-workspace' : ''}`}>
      <div className="tabs">
        <button className={tab === 'long' ? 'selected' : ''} onClick={() => setTab('long')}>
          <Brain size={16} />
          {compact ? 'Panjang' : 'Jangka panjang'}
          <span>
            {activeLong}/{engine.longCapacity}
          </span>
        </button>
        <button className={tab === 'short' ? 'selected' : ''} onClick={() => setTab('short')}>
          <Clock3 size={16} />
          {compact ? 'Pendek' : 'Jangka pendek'}
          <span>
            {activeShort}/{engine.shortCapacity}
          </span>
        </button>
        <button className={tab === 'history' ? 'selected' : ''} onClick={() => setTab('history')}>
          <History size={16} />
          Riwayat
        </button>
      </div>
      <div className="memory-toolbar">
        <SearchField value={search} onChange={setSearch} placeholder="Cari memori…" />
        {tab !== 'history' && (
          <Button variant="secondary" onClick={() => setEditor('new')}>
            <Plus size={15} />
            {!compact && 'Tambahkan'}
          </Button>
        )}
      </div>
      {tab !== 'history' && (
        <>
          <div className="memory-policy">
            <span className="provider-dot" />
            <span>
              {tab === 'long'
                ? `OpenRouter · setiap ${engine.longCadence} putaran · maksimum ${engine.longCapacity} paragraf`
                : `Groq · setiap ${engine.shortCadence} putaran · maksimum ${engine.shortCapacity} paragraf`}
            </span>
          </div>
          <label className="checkbox-label small">
            <input type="checkbox" checked={archive} onChange={(e) => setArchive(e.target.checked)} />
            Tampilkan arsip
          </label>
          {list.length ? (
            <div className="memory-list">
              {list.map((m) => (
                <article className={`memory-entry ${m.status === 'archived' ? 'archived' : ''}`} key={m.id}>
                  <div className="memory-entry-meta">
                    <Badge tone={m.status === 'uncertain' ? 'amber' : ''}>{m.category}</Badge>
                    {m.protected && <LockKeyhole size={13} />}
                    <span>
                      {Math.round(m.confidence * 100)}% · v{m.version}
                    </span>
                  </div>
                  <p>{m.content}</p>
                  {m.sourceMessageIds.length > 0 && (
                    <details>
                      <summary className="small muted">Sumber · {m.sourceMessageIds.length} pesan</summary>
                      <p className="small muted">{m.sourceMessageIds.join(', ')}</p>
                    </details>
                  )}
                  <div className="memory-source">
                    <span>
                      {m.sourceType} · {timeAgo(m.updatedAt)}
                    </span>
                    <div>
                      <IconMemory label="Sunting memori" onClick={() => setEditor(m)}>
                        <Pencil size={14} />
                      </IconMemory>
                      {m.status !== 'archived' ? (
                        <IconMemory
                          label="Arsipkan memori"
                          onClick={() =>
                            void run(async () => {
                              if (
                                await confirmAction(
                                  'Arsipkan memori?',
                                  'Memori tidak lagi dikirim ke AI. Versi lama tetap bisa dipulihkan.',
                                  true,
                                )
                              )
                                await editMemory({ ...m, status: 'archived' }, 'Diarsipkan manual.');
                            })
                          }
                        >
                          <Archive size={14} />
                        </IconMemory>
                      ) : (
                        <IconMemory
                          label="Aktifkan kembali"
                          onClick={() =>
                            void run(() =>
                              editMemory({ ...m, status: 'active' }, 'Diaktifkan kembali manual.'),
                            )
                          }
                        >
                          <RotateCcw size={14} />
                        </IconMemory>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon={<Brain size={25} />}
              title={search ? 'Tidak ada memori yang cocok' : 'Hal penting akan menetap di sini'}
              description="AI hanya menyimpan informasi yang relevan setelah jadwal terpenuhi. Tidak ada memori yang dibuat sekadar mengisi ruang."
            />
          )}
          <p className="memory-assurance">
            <ShieldCheck size={14} />
            Setiap perubahan tercatat. Tidak ada campuran antar sesi.
            {tab === 'short' && ' Reaktivasi memori kedaluwarsa memperbarui masa berlaku selama 7 hari.'}
          </p>
        </>
      )}
      {tab === 'history' && (
        <div className="memory-history">
          {history
            .filter((h) =>
              `${h.before?.content ?? ''} ${h.after?.content ?? ''} ${h.reason}`
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((h) => (
              <article key={h.id}>
                <div className="history-marker" />
                <div className="history-meta">
                  <Badge>{h.changeType}</Badge>
                  <span>
                    {h.provider} · {timeAgo(h.createdAt)}
                  </span>
                </div>
                {h.before && (
                  <div className="history-before">
                    <small>SEBELUM</small>
                    <p>{h.before.content}</p>
                  </div>
                )}
                {h.after && (
                  <div className="history-after">
                    <small>SESUDAH · {h.after.status}</small>
                    <p>{h.after.content}</p>
                  </div>
                )}
                <p className="small muted">{h.reason}</p>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void run(async () => {
                      if (
                        await confirmAction(
                          'Pulihkan versi sebelumnya?',
                          'Perubahan pemulihan juga dicatat sebagai versi baru.',
                        )
                      )
                        await restoreMemory(h.id, sessionId);
                    }, 'Versi memori dipulihkan.')
                  }
                >
                  <RotateCcw size={14} />
                  Urungkan perubahan
                </Button>
              </article>
            ))}
          {!history.length && (
            <EmptyState
              compact
              icon={<Search size={24} />}
              title="Belum ada perubahan"
              description="Riwayat sebelum dan sesudah setiap perubahan akan terlihat di sini."
            />
          )}
        </div>
      )}
      {editor && (
        <MemoryEditor
          sessionId={sessionId}
          layer={tab === 'short' ? 'short' : 'long'}
          memory={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(undefined)}
        />
      )}
    </div>
  );
}
function IconMemory({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button className="icon-button tiny" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}
