import { useState } from 'react';
import { ShieldCheck, Dice5, GitBranch, Package, Plus, Check, Save, History, Trash2 } from 'lucide-react';
import { Session, stamp } from '../../types/domain';
import { useApp } from '../../app/store';
import { Button, Field, Badge, useAction, IconButton } from '../../components/common/ui';
import { promptText, confirmAction } from '../../components/dialogs/Modal';
import { updateSession } from '../../sessions/service';
import { changeResource, storyRoll } from '../../world/engine';
import { createCheckpoint, forkCheckpoint } from '../../import-export/packages';
import { repo } from '../../database/repositories/repository';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { navigate } from '../../app/router';
export function StoryTools({ session }: { session: Session }) {
  const [boundaries, setBoundaries] = useState(session.boundaries);
  const [sides, setSides] = useState(20);
  const [threshold, setThreshold] = useState(10);
  const [roll, setRoll] = useState<number>();
  const [resourceName, setResourceName] = useState('');
  const [delta, setDelta] = useState(1);
  const generating = useApp((s) => !!s.generating[session.id]);
  const globalEngine = useApp((s) => s.settings.engine);
  const engine = { ...globalEngine, ...session.engineOverrides };
  const { run, busy } = useAction();
  const { data: checkpoints } = useLiveQuery(() => repo.forSession('backups', session.id), [session.id], []);
  return (
    <div className="story-tools">
      {engine.features.boundaries && (
        <section className="settings-block">
          <h3>
            <ShieldCheck size={18} />
            Batas kenyamanan
          </h3>
          <p className="small muted">
            Instruksi wajib dalam konteks, bukan jaminan filter sempurna. Periksa respons AI dan ubah kapan
            saja.
          </p>
          <Field label="Batas & preferensi konten">
            <textarea
              value={boundaries}
              maxLength={2000}
              rows={3}
              onChange={(e) => setBoundaries(e.target.value)}
              placeholder="Misalnya: tanpa horor tubuh, romansa perlahan, fade-to-black untuk adegan tertentu."
            />
          </Field>
          <Button
            variant="secondary"
            onClick={() =>
              void run(() => updateSession(session.id, { boundaries }), 'Batas kenyamanan disimpan.')
            }
          >
            <Save size={15} />
            Simpan batas
          </Button>
        </section>
      )}
      {engine.features.storyThreads && (
        <section className="settings-block">
          <h3>
            <GitBranch size={18} />
            Benang cerita
          </h3>
          <p className="small muted">
            Pertanyaan terbuka dan tujuan yang ingin kamu ikuti. Narator membaca yang belum selesai tanpa
            memaksakan hasil.
          </p>
          {session.threads.map((t) => (
            <div className={`thread-row ${t.resolved ? 'resolved' : ''}`} key={t.id}>
              <button
                aria-label={t.resolved ? 'Buka kembali benang' : 'Selesaikan benang'}
                className="thread-check"
                onClick={() =>
                  void run(() =>
                    updateSession(session.id, {
                      threads: session.threads.map((x) =>
                        x.id === t.id ? { ...x, resolved: !x.resolved } : x,
                      ),
                    }),
                  )
                }
              >
                {t.resolved && <Check size={13} />}
              </button>
              <span>{t.title}</span>
              <IconButton
                label="Hapus benang"
                onClick={() =>
                  void run(async () => {
                    if (await confirmAction('Hapus benang cerita?', t.title, true))
                      await updateSession(session.id, {
                        threads: session.threads.filter((x) => x.id !== t.id),
                      });
                  })
                }
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
          <Button
            variant="ghost"
            onClick={() =>
              void run(async () => {
                const title = await promptText(
                  'Benang cerita baru',
                  'Apa yang masih belum terselesaikan?',
                  '',
                  200,
                );
                if (title)
                  await updateSession(session.id, {
                    threads: [...session.threads, { id: stamp().id, title, resolved: false }],
                  });
              })
            }
          >
            <Plus size={15} />
            Tambahkan benang
          </Button>
        </section>
      )}
      {engine.features.storyDice && (
        <section className="settings-block">
          <h3>
            <Dice5 size={18} />
            Dadu cerita
          </h3>
          <p className="small muted">
            Saat kamu ingin unsur kebetulan. Hasil dicatat, tetapi tindakan berikutnya tetap milikmu.
          </p>
          <div className="inline-actions">
            <select
              aria-label="Jenis dadu"
              value={sides}
              onChange={(e) => {
                setSides(+e.target.value);
                setThreshold((n) => Math.min(n, +e.target.value));
              }}
            >
              {[4, 6, 8, 10, 12, 20, 100].map((n) => (
                <option key={n} value={n}>
                  D{n}
                </option>
              ))}
            </select>
            <Field label="Ambang berhasil">
              <input
                type="number"
                min={1}
                max={sides}
                value={threshold}
                onChange={(e) => setThreshold(+e.target.value)}
              />
            </Field>
            <Button
              onClick={() =>
                void run(async () => {
                  const label = await promptText(
                    'Lempar dadu',
                    'Untuk apa lemparan ini?',
                    'Uji peluang',
                    100,
                  );
                  if (label) {
                    const result = await storyRoll(session.id, sides, label, threshold);
                    setRoll(result.result);
                  }
                })
              }
            >
              Lempar
              <Dice5 size={16} />
            </Button>
            {roll !== undefined && <span className="dice-result">{roll}</span>}
          </div>
        </section>
      )}
      {engine.features.resourceLedger && (
        <section className="settings-block">
          <h3>
            <Package size={18} />
            Inventaris naratif
          </h3>
          <p className="small muted">
            Perubahan jumlah memerlukan tindakanmu dan tercatat pada linimasa. Narator tidak diberi wewenang
            mengubah angka.
          </p>
          <div className="resource-list">
            {session.resources.map((r) => (
              <div key={r.id}>
                <span>{r.name}</span>
                <Badge>{r.quantity}</Badge>
              </div>
            ))}
          </div>
          <div className="form-grid">
            <Field label="Nama sumber daya">
              <input
                value={resourceName}
                maxLength={80}
                onChange={(e) => setResourceName(e.target.value)}
                placeholder="Koin perak"
              />
            </Field>
            <Field label="Perubahan (+ / −)">
              <input type="number" value={delta} onChange={(e) => setDelta(+e.target.value)} />
            </Field>
          </div>
          <Button
            variant="secondary"
            disabled={!resourceName.trim()}
            onClick={() =>
              void run(() => changeResource(session.id, resourceName, delta), 'Inventaris diperbarui.')
            }
          >
            <Plus size={15} />
            Catat perubahan
          </Button>
        </section>
      )}
      {engine.features.checkpoints && (
        <section className="settings-block">
          <h3>
            <History size={18} />
            Checkpoint & kemungkinan lain
          </h3>
          <p className="small muted">
            Simpan keadaan lengkap sesi. Membuka checkpoint membuat cabang baru tanpa menimpa cerita ini.
          </p>
          {checkpoints
            .filter((b) => b.type === 'checkpoint')
            .map((b) => (
              <div className="checkpoint-row" key={b.id}>
                <span>
                  <strong>{b.name}</strong>
                  <small>{new Date(b.createdAt).toLocaleString('id-ID')}</small>
                </span>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void run(async () => {
                      const result = await forkCheckpoint(b);
                      if (result.sessionIds[0]) navigate(`/chat/${result.sessionIds[0]}`);
                    })
                  }
                >
                  Buat cabang
                </Button>
                <IconButton
                  label="Hapus checkpoint"
                  onClick={() =>
                    void run(async () => {
                      if (
                        await confirmAction(
                          'Hapus checkpoint?',
                          'Snapshot ini tidak bisa dipulihkan setelah dihapus.',
                          true,
                        )
                      )
                        await repo.remove('backups', b.id, session.id);
                    })
                  }
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            ))}
          <Button
            variant="secondary"
            disabled={busy || generating}
            onClick={() =>
              void run(async () => {
                const name = await promptText(
                  'Checkpoint baru',
                  'Nama momen ini',
                  `Sebelum babak ${session.completedRounds + 1}`,
                  120,
                );
                if (name) await createCheckpoint(session.id, name);
              }, 'Checkpoint disimpan.')
            }
          >
            <Save size={15} />
            Simpan momen ini
          </Button>
        </section>
      )}
    </div>
  );
}
