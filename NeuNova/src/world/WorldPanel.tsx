import { useState } from 'react';
import {
  Globe2,
  Clock3,
  MapPin,
  Plus,
  Play,
  Pause,
  CalendarClock,
  Brain,
  GitBranch,
  ArrowRight,
} from 'lucide-react';
import { repo } from '../database/repositories/repository';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { now, stamp, type Entity } from '../types/domain';
import { Button, Field, Badge, EmptyState, useAction, Switch, IconButton } from '../components/common/ui';
import { Modal, promptText, confirmAction } from '../components/dialogs/Modal';
import { advanceWorld, learnFact, relationshipSignal } from './engine';
import { useApp } from '../app/store';
function ScheduleEditor({ npc, onClose }: { npc: Entity<'npc_states'>; onClose: () => void }) {
  const { data } = useLiveQuery(() => repo.forSession('npc_schedules', npc.sessionId), [npc.sessionId], []);
  const [entries, setEntries] = useState<Entity<'npc_schedules'>['entries']>();
  const existing = data.find((s) => s.characterId === npc.characterId);
  const values = entries ?? existing?.entries ?? [];
  const { run } = useAction();
  const toTime = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const toMinute = (s: string) => {
    const [h, m] = s.split(':').map(Number);
    return h * 60 + m;
  };
  return (
    <Modal
      title="Rutinitas karakter"
      subtitle="Jadwal mengikuti waktu fiksi. Peristiwa dapat menginterupsi rutinitas."
      onClose={onClose}
    >
      <div className="modal-body">
        {values.map((e, i) => (
          <div className="schedule-entry" key={i}>
            <div className="form-grid">
              <Field label="Mulai">
                <input
                  type="time"
                  value={toTime(e.start)}
                  onChange={(event) =>
                    setEntries(
                      values.map((v, n) => (n === i ? { ...v, start: toMinute(event.target.value) } : v)),
                    )
                  }
                />
              </Field>
              <Field label="Selesai">
                <input
                  type="time"
                  value={toTime(e.end === 1440 ? 0 : e.end)}
                  onChange={(event) =>
                    setEntries(
                      values.map((v, n) => (n === i ? { ...v, end: toMinute(event.target.value) } : v)),
                    )
                  }
                />
              </Field>
              <Field label="Lokasi">
                <input
                  value={e.location}
                  onChange={(event) =>
                    setEntries(values.map((v, n) => (n === i ? { ...v, location: event.target.value } : v)))
                  }
                />
              </Field>
              <Field label="Aktivitas">
                <input
                  value={e.activity}
                  onChange={(event) =>
                    setEntries(values.map((v, n) => (n === i ? { ...v, activity: event.target.value } : v)))
                  }
                />
              </Field>
            </div>
            <Button variant="ghost" onClick={() => setEntries(values.filter((_, n) => n !== i))}>
              Hapus rentang
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          onClick={() =>
            setEntries([...values, { start: 480, end: 1080, location: npc.location, activity: 'Bekerja' }])
          }
        >
          <Plus size={15} />
          Tambahkan rutinitas
        </Button>
      </div>
      <div className="modal-footer">
        <Button
          onClick={() =>
            void run(async () => {
              await repo.put('npc_schedules', {
                ...(existing ?? stamp()),
                sessionId: npc.sessionId,
                characterId: npc.characterId,
                entries: values,
              });
              onClose();
            }, 'Jadwal disimpan.')
          }
        >
          Simpan jadwal
        </Button>
      </div>
    </Modal>
  );
}
export function WorldPanel({ sessionId }: { sessionId: string }) {
  const { data: worlds } = useLiveQuery(() => repo.forSession('world_states', sessionId), [sessionId], []);
  const { data: npcs } = useLiveQuery(() => repo.forSession('npc_states', sessionId), [sessionId], []);
  const { data: characters } = useLiveQuery(() => repo.forSession('characters', sessionId), [sessionId], []);
  const { data: events } = useLiveQuery(() => repo.forSession('world_events', sessionId), [sessionId], []);
  const { data: relations } = useLiveQuery(
    () => repo.forSession('relationships', sessionId),
    [sessionId],
    [],
  );
  const [schedule, setSchedule] = useState<Entity<'npc_states'>>();
  const [eventEditor, setEventEditor] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [condition, setCondition] = useState('');
  const [delay, setDelay] = useState(30);
  const { run, busy } = useAction();
  const globalEngine = useApp((s) => s.settings.engine);
  const { data: session } = useLiveQuery(() => repo.get('sessions', sessionId), [sessionId], undefined);
  const engine = { ...globalEngine, ...session?.engineOverrides };
  const world = worlds[0];
  if (!world)
    return (
      <EmptyState
        title="Dunia belum siap"
        description="Buka kembali sesi atau pulihkan salinan yang menyertakan keadaan dunia."
      />
    );
  const clock = `${String(Math.floor((world.minute % 1440) / 60)).padStart(2, '0')}:${String(world.minute % 60).padStart(2, '0')}`;
  const points = characters.slice(0, 10).map((c, i, all) => ({
    ...c,
    x: 200 + Math.cos((i / all.length) * Math.PI * 2 - Math.PI / 2) * 125,
    y: 145 + Math.sin((i / all.length) * Math.PI * 2 - Math.PI / 2) * 100,
  }));
  return (
    <div className="world-panel">
      <div className="world-header">
        <div>
          <div className="eyebrow">
            <Globe2 size={14} />
            DUNIA PERSISTEN
          </div>
          <h2>
            Hari {world.day}
            <span>{clock}</span>
          </h2>
          <p>
            <MapPin size={14} />
            {world.location}
          </p>
        </div>
        <div className="inline-actions">
          <IconButton
            label={world.paused ? 'Lanjutkan simulasi' : 'Jeda simulasi'}
            onClick={() =>
              void run(() =>
                repo.put('world_states', {
                  ...world,
                  paused: !world.paused,
                  lastTickAt: now(),
                  updatedAt: now(),
                }),
              )
            }
          >
            {world.paused ? <Play size={19} /> : <Pause size={19} />}
          </IconButton>
          <Button
            variant="secondary"
            disabled={busy || world.paused}
            onClick={() =>
              void run(() => advanceWorld(sessionId, 30, engine), 'Dunia maju 30 menit tanpa panggilan AI.')
            }
          >
            <Clock3 size={15} />
            +30 menit
          </Button>
        </div>
      </div>
      <div className="world-setting">
        <p>{world.environment}</p>
        <Button
          variant="ghost"
          onClick={() =>
            void run(async () => {
              const location = await promptText('Lokasi adegan', 'Lokasi saat ini', world.location, 160);
              if (location) await repo.put('world_states', { ...world, location, updatedAt: now() });
            })
          }
        >
          Ubah lokasi
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            void run(async () => {
              const environment = await promptText(
                'Lingkungan dunia',
                'Kondisi lingkungan',
                world.environment,
                1000,
              );
              if (environment) await repo.put('world_states', { ...world, environment, updatedAt: now() });
            })
          }
        >
          Ubah lingkungan
        </Button>
      </div>
      <div className="world-conditions">
        {world.conditions.map((c) => (
          <Badge key={c}>{c}</Badge>
        ))}
      </div>
      <h3 className="panel-section-title">Kehidupan di luar percakapan</h3>
      <div className="npc-state-list">
        {npcs.map((npc) => {
          const c = characters.find((c) => c.id === npc.characterId);
          return (
            <article key={npc.id}>
              <div className="character-mini">
                <span
                  className="character-avatar"
                  style={{ '--character-color': c?.color ?? '#b39ae4' } as React.CSSProperties}
                >
                  {c?.name[0]}
                </span>
                <div>
                  <strong>{c?.name ?? 'NPC'}</strong>
                  <small>
                    {npc.location} · {npc.activity}
                  </small>
                </div>
                <Badge>{npc.emotion}</Badge>
              </div>
              <p className="small muted">Tujuan: {npc.goal || 'Belum ditetapkan'}</p>
              <div className="inline-actions">
                <Button variant="ghost" onClick={() => setSchedule(npc)}>
                  <CalendarClock size={14} />
                  Jadwal
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void run(async () => {
                      const fact = await promptText(
                        'Ajarkan fakta pada karakter',
                        'Informasi yang sah dipelajari',
                        '',
                        1000,
                      );
                      if (fact) await learnFact(npc.id, sessionId, fact, 'manual-player-confirmed');
                    }, 'Pengetahuan karakter diperbarui.')
                  }
                >
                  <Brain size={14} />
                  Ajarkan fakta
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void run(async () => {
                      const source = await promptText(
                        'Peristiwa yang membangun kepercayaan',
                        'Bukti interaksi',
                        '',
                        300,
                      );
                      if (source) {
                        const event = {
                          ...stamp(),
                          sessionId,
                          title: `Relasi ${c?.name ?? 'NPC'}`,
                          description: source,
                          dueMinute: world.minute,
                          state: 'occurred' as const,
                          effects: [],
                        };
                        await repo.put('world_events', event);
                        await relationshipSignal(sessionId, npc.characterId, 'player', 3, 2, event.id);
                      }
                    })
                  }
                >
                  <GitBranch size={14} />
                  Catat relasi
                </Button>
              </div>
              <details>
                <summary>{npc.knownFacts.length} fakta yang diketahui</summary>
                <ul>
                  {npc.knownFacts.map((k, i) => (
                    <li key={i}>
                      {k.fact}
                      <small> · {k.source}</small>
                    </li>
                  ))}
                </ul>
              </details>
            </article>
          );
        })}
        {!npcs.length && (
          <p className="muted small">Tambahkan karakter sesi untuk menjalankan rutinitas NPC.</p>
        )}
      </div>
      {characters.length > 0 && (
        <section className="relationship-section">
          <h3>Konstelasi hubungan</h3>
          <svg
            viewBox="0 0 400 280"
            className="relationship-graph"
            role="img"
            aria-label="Grafik hubungan karakter berdasarkan bukti interaksi"
          >
            {relations.map((r) => {
              const from = points.find((p) => p.id === r.fromId);
              const to = r.toId === 'player' ? { x: 200, y: 145 } : points.find((p) => p.id === r.toId);
              return from && to ? (
                <g key={r.id}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={r.trust >= 0 ? 'var(--accent)' : '#d58a86'}
                    strokeWidth={1 + Math.abs(r.trust) / 25}
                    opacity=".7"
                  />
                  <title>
                    Kepercayaan {r.trust}; kedekatan {r.affinity}
                  </title>
                </g>
              ) : null;
            })}
            <circle cx="200" cy="145" r="24" fill="var(--surface)" stroke="var(--accent)" />
            <text x="200" y="149" textAnchor="middle">
              Pemain
            </text>
            {points.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="22" fill="var(--surface)" stroke={p.color} />
                <text x={p.x} y={p.y + 4} textAnchor="middle">
                  {p.name[0]}
                </text>
                <text x={p.x} y={p.y + 38} textAnchor="middle" className="graph-label">
                  {p.name}
                </text>
              </g>
            ))}
          </svg>
          <p className="small muted">
            Garis hanya muncul setelah relasi tercatat. Angka menggambarkan sikap NPC, bukan perasaan pemain.
          </p>
          {relations.map((r) => (
            <div className="relation-row" key={r.id}>
              <span>
                {characters.find((c) => c.id === r.fromId)?.name} <ArrowRight size={12} />{' '}
                {r.toId === 'player' ? 'Pemain' : characters.find((c) => c.id === r.toId)?.name}
              </span>
              <span>
                Kepercayaan {r.trust} · Kedekatan {r.affinity}
              </span>
            </div>
          ))}
        </section>
      )}
      <div className="section-title">
        <h3>Peristiwa & konsekuensi</h3>
        <Button variant="secondary" onClick={() => setEventEditor(true)}>
          <Plus size={15} />
          Peristiwa
        </Button>
      </div>
      <div className="world-timeline">
        {events
          .sort((a, b) => b.dueMinute - a.dueMinute)
          .slice(0, 50)
          .map((e) => (
            <article key={e.id}>
              <span className="timeline-bullet" />
              <div>
                <Badge tone={e.state === 'pending' ? 'amber' : ''}>
                  {e.state === 'pending' ? 'Mendatang' : e.state === 'occurred' ? 'Terjadi' : 'Dibatalkan'}
                </Badge>
                <h4>{e.title}</h4>
                <p>{e.description}</p>
                <small>
                  Waktu dunia: hari {1 + Math.floor(e.dueMinute / 1440)},{' '}
                  {String(Math.floor((e.dueMinute % 1440) / 60)).padStart(2, '0')}:
                  {String(e.dueMinute % 60).padStart(2, '0')}
                </small>
                {e.state === 'pending' && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void run(async () => {
                        if (
                          await confirmAction(
                            'Batalkan peristiwa?',
                            'Peristiwa tetap tercatat tanpa menerapkan efek.',
                          )
                        )
                          await repo.put('world_events', { ...e, state: 'dismissed', updatedAt: now() });
                      })
                    }
                  >
                    Batalkan
                  </Button>
                )}
              </div>
            </article>
          ))}
        {!events.length && (
          <EmptyState
            compact
            title="Belum ada peristiwa"
            description="Jadwalkan konsekuensi. Saat waktunya tiba, keadaan dunia diperbarui secara lokal."
          />
        )}
      </div>
      <Switch
        label="Jeda dunia"
        description="Saat aktif, waktu tidak bergerak otomatis. Catch-up saat kembali dibatasi 6 jam fiksi."
        checked={world.paused}
        onChange={(paused) =>
          void run(() => repo.put('world_states', { ...world, paused, lastTickAt: now() }))
        }
      />
      {schedule && <ScheduleEditor npc={schedule} onClose={() => setSchedule(undefined)} />}{' '}
      {eventEditor && (
        <Modal title="Konsekuensi yang akan datang" onClose={() => setEventEditor(false)}>
          <div className="modal-body">
            <Field label="Nama peristiwa">
              <input value={eventTitle} maxLength={160} onChange={(e) => setEventTitle(e.target.value)} />
            </Field>
            <Field label="Terjadi dalam (menit dunia)">
              <input
                type="number"
                min={1}
                max={10080}
                value={delay}
                onChange={(e) => setDelay(+e.target.value)}
              />
            </Field>
            <Field label="Perubahan kondisi dunia">
              <textarea
                rows={3}
                maxLength={300}
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="Contoh: Gerbang pelabuhan ditutup karena badai."
              />
            </Field>
            <p className="small muted">
              Efek lingkungan tidak menentukan tindakan, perasaan, atau pilihan pemain.
            </p>
          </div>
          <div className="modal-footer">
            <Button
              disabled={!eventTitle.trim() || !condition.trim() || delay < 1}
              onClick={() =>
                void run(async () => {
                  await repo.put('world_events', {
                    ...stamp(),
                    sessionId,
                    title: eventTitle,
                    description: condition,
                    dueMinute: world.minute + Math.floor(delay),
                    state: 'pending',
                    effects: [{ condition }],
                  });
                  setEventEditor(false);
                  setEventTitle('');
                  setCondition('');
                }, 'Peristiwa dijadwalkan.')
              }
            >
              Jadwalkan
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
