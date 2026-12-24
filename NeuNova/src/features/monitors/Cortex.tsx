import { useState } from 'react';
import {
  Activity,
  SlidersHorizontal,
  Play,
  Clock3,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  RotateCcw,
  Search,
  Zap,
  GitBranch,
} from 'lucide-react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import {
  Button,
  PageHeading,
  Badge,
  EmptyState,
  Field,
  Switch,
  SearchField,
  useAction,
} from '../../components/common/ui';
import { Modal } from '../../components/dialogs/Modal';
import { PROVIDERS, PROVIDER_NAMES, PROVIDER_ROLES, stageNodeLabel } from '../../types/defaults';
import { type NodeConfig, type Provider, now } from '../../types/domain';
import { useApp } from '../../app/store';
import { navigate, useRoute } from '../../app/router';
import { retryJob, drainQueue, cancelJob } from '../../ai/orchestrator/queue';
import { testProvider } from '../../monitoring/service';
import { useStageCredentials } from '../../hooks/useStageCredentials';
import { redact } from '../../core/security/redact';
function NodeEditor({ node, onClose }: { node: NodeConfig; onClose: () => void }) {
  const [value, setValue] = useState(node);
  const { run, busy } = useAction();
  const [configuration, setConfiguration] = useState(JSON.stringify(node.configuration, null, 2));
  return (
    <Modal
      title={`${stageNodeLabel(node)} · Konfigurasi stage`}
      subtitle="Satu stage menyimpan satu kunci per provider. Ini bukan permintaan yang berjalan terus."
      onClose={onClose}
    >
      <div className="modal-body">
        <Switch
          label="Node aktif"
          checked={value.enabled}
          onChange={(enabled) => setValue({ ...value, enabled, status: enabled ? 'READY' : 'DISABLED' })}
        />
        <div className="form-grid">
          <Field label="Tugas">
            <input value={value.task} onChange={(e) => setValue({ ...value, task: e.target.value })} />
          </Field>
          <Field label="ID model">
            <input value={value.model} onChange={(e) => setValue({ ...value, model: e.target.value })} />
          </Field>
          <Field label="Prioritas">
            <input
              type="number"
              min={0}
              max={100}
              value={value.priority}
              onChange={(e) => setValue({ ...value, priority: +e.target.value })}
            />
          </Field>
          <Field label="Timeout (ms)">
            <input
              type="number"
              min={5000}
              max={180000}
              value={value.timeoutMs}
              onChange={(e) => setValue({ ...value, timeoutMs: +e.target.value })}
            />
          </Field>
          <Field label="Retry">
            <input
              type="number"
              min={0}
              max={3}
              value={value.retries}
              onChange={(e) => setValue({ ...value, retries: +e.target.value })}
            />
          </Field>
          <Field label="Batas output node">
            <input
              type="number"
              min={128}
              max={16000}
              value={value.tokenBudget}
              onChange={(e) => setValue({ ...value, tokenBudget: +e.target.value })}
            />
          </Field>
        </div>
        <Field
          label="Metadata konfigurasi (JSON)"
          hint="Hanya metadata primitif. Parameter API yang tidak didukung tidak dikirim otomatis."
        >
          <textarea rows={3} value={configuration} onChange={(e) => setConfiguration(e.target.value)} />
        </Field>
        <p className="small muted">
          Tugas utama: narration (Gemini), long-memory (OpenRouter), short-memory (Groq). Stage aktif dengan
          prioritas sama dipilih bergiliran antarpermintaan, bukan dijalankan semuanya sekaligus.
        </p>
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await repo.put('node_configs', {
                ...value,
                configuration: JSON.parse(configuration) as NodeConfig['configuration'],
                updatedAt: now(),
              });
              onClose();
            }, 'Node diperbarui.')
          }
        >
          Simpan node
        </Button>
      </div>
    </Modal>
  );
}
export default function Cortex() {
  const { params } = useRoute();
  const [tab, setTab] = useState(params.get('tab') ?? 'overview');
  const [provider, setProvider] = useState<Provider>('gemini');
  const [editing, setEditing] = useState<NodeConfig>();
  const [search, setSearch] = useState('');
  const { run, busy } = useAction();
  const settings = useApp((s) => s.settings);
  const { available } = useStageCredentials();
  const { data: nodes } = useLiveQuery(() => repo.all('node_configs'), [], []);
  const { data: health } = useLiveQuery(() => repo.all('api_providers'), [], []);
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const { data: jobs } = useLiveQuery(
    async () =>
      (
        await Promise.all((await repo.all('sessions')).map((s) => repo.forSession('task_queue', s.id)))
      ).flat(),
    [],
    [],
  );
  const { data: logs } = useLiveQuery(
    async () =>
      (
        await Promise.all((await repo.all('sessions')).map((s) => repo.forSession('request_logs', s.id)))
      ).flat(),
    [],
    [],
  );
  const pending = jobs.filter((j) => ['pending', 'working'].includes(j.status));
  const failures = logs.filter((l) => l.status === 'error');
  const latency = logs.length
    ? Math.round(logs.reduce((n, l) => n + l.durationMs, 0) / logs.length)
    : undefined;
  return (
    <div className="page cortex-page">
      <PageHeading
        eyebrow="RUANG KERJA KECERDASAN"
        title={
          <>
            Cortex <span className="heading-orbit">✦</span>
          </>
        }
        description="Lihat apa yang benar-benar dikerjakan AI. Tidak ada aktivitas yang disimulasikan."
        actions={
          <Button variant="secondary" onClick={() => navigate('/settings?tab=providers')}>
            <SlidersHorizontal size={16} />
            Konfigurasi provider
          </Button>
        }
      />
      <div className="monitor-stats">
        <div>
          <span>
            <GitBranch size={16} />
            Stage API
          </span>
          <strong>
            {new Set(nodes.map((n) => n.slot)).size}
            <small> stage</small>
          </strong>
          <p>
            {nodes.length} slot provider · {PROVIDERS.reduce((n, p) => n + available[p].length, 0)} kunci
            tersedia
          </p>
        </div>
        <div>
          <span>
            <Activity size={16} />
            Permintaan tercatat
          </span>
          <strong>{logs.length}</strong>
          <p>Hanya dari aktivitas sesi nyata</p>
        </div>
        <div>
          <span>
            <Clock3 size={16} />
            Latensi rata-rata
          </span>
          <strong>
            {latency === undefined ? '—' : latency}
            <small>{latency !== undefined ? 'ms' : ''}</small>
          </strong>
          <p>{latency === undefined ? 'Belum ada pengukuran' : 'Seluruh rekaman yang tersimpan'}</p>
        </div>
        <div>
          <span>
            <AlertTriangle size={16} />
            Perlu perhatian
          </span>
          <strong>
            {jobs.filter((j) => j.status === 'failed').length +
              nodes.filter((n) => n.status === 'ERROR' || n.status === 'LIMIT').length}
          </strong>
          <p>{pending.length} tugas menunggu / berjalan</p>
        </div>
      </div>
      <div className="tabs monitor-tabs">
        {[
          { id: 'overview', label: 'Ringkasan' },
          { id: 'nodes', label: `${nodes.length} slot provider` },
          { id: 'queue', label: 'Antrean tugas' },
          { id: 'logs', label: 'Diagnostik' },
        ].map((t) => (
          <button key={t.id} className={tab === t.id ? 'selected' : ''} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'queue' && pending.length > 0 && <span>{pending.length}</span>}
          </button>
        ))}
      </div>
      {tab === 'overview' && (
        <>
          <div className="provider-overview">
            {PROVIDERS.map((p) => {
              const status = health.find((h) => h.provider === p);
              const working = nodes.some((n) => n.provider === p && n.status === 'WORKING');
              return (
                <section key={p}>
                  <div className="provider-card-heading">
                    <span className={`provider-logo ${p}`}>
                      {p === 'gemini' ? '✦' : p === 'openrouter' ? '⇄' : 'g'}
                    </span>
                    <Badge>{available[p].length} kunci</Badge>
                  </div>
                  <h3>{PROVIDER_NAMES[p]}</h3>
                  <p>{PROVIDER_ROLES[p]}</p>
                  <div className="provider-model">{settings.providers[p].model}</div>
                  <div className="health-line">
                    <span className={`status-dot ${status?.status === 'ready' ? '' : 'neutral'}`} />
                    {working
                      ? 'Sedang bekerja'
                      : status?.status === 'ready'
                        ? `Tes T${status.stage ?? 1} terakhir berhasil`
                        : status?.status === 'error'
                          ? `Tes T${status.stage ?? 1} terakhir gagal`
                          : 'Belum diuji'}
                  </div>
                  <small>
                    {status?.testedAt
                      ? new Date(status.testedAt).toLocaleString('id-ID')
                      : 'Status model harus diverifikasi dengan kunci API.'}
                  </small>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const stage = available[p][0] ?? 1;
                        await testProvider(p, settings.providers[p].model, undefined, stage);
                      }, 'Model berhasil merespons tes nyata.')
                    }
                  >
                    <Zap size={15} />
                    Uji T{available[p][0] ?? 1}
                  </Button>
                </section>
              );
            })}
          </div>
          <div className="routing-explainer">
            <div className="eyebrow">ORKESTRASI HIBRIDA</div>
            <h3>Satu narator. Dua penjaga kontinuitas.</h3>
            <div className="routing-flow">
              <span>
                <strong>Narasi</strong>Gemini<small>Setiap generasi</small>
              </span>
              <ArrowUpRight size={20} />
              <span>
                <strong>Memori</strong>OpenRouter<small>Setiap {settings.engine.longCadence} putaran*</small>
              </span>
              <ArrowUpRight size={20} />
              <span>
                <strong>Analisis</strong>Groq<small>Setiap {settings.engine.shortCadence} putaran*</small>
              </span>
            </div>
            <p>
              *Pemeliharaan dijalankan bila dijadwalkan dan aktif. Saat bersamaan, OpenRouter mendahului Groq.
              UI tidak menunggu ekstraksi memori.
            </p>
          </div>
        </>
      )}
      {tab === 'nodes' && (
        <>
          <div className="toolbar">
            <div className="filter-pills">
              {PROVIDERS.map((p) => (
                <button key={p} className={provider === p ? 'selected' : ''} onClick={() => setProvider(p)}>
                  {PROVIDER_NAMES[p]} <span>{nodes.filter((n) => n.provider === p).length}</span>
                </button>
              ))}
            </div>
            <span className="small muted">
              READY = konfigurasi siap, bukan bukti API online. Cortex tidak memerlukan kunci terpisah.
            </span>
          </div>
          <div className="node-grid">
            {nodes
              .filter((n) => n.provider === provider)
              .sort((a, b) => a.slot - b.slot)
              .map((n) => (
                <button
                  key={n.id}
                  className={`node-tile ${n.enabled ? 'enabled' : ''}`}
                  onClick={() => setEditing(n)}
                >
                  <div>
                    <code>
                      T{n.slot} · {PROVIDER_NAMES[n.provider]}
                    </code>
                    <span className={`node-status ${n.status.toLowerCase()}`}>{n.status}</span>
                  </div>
                  <h3>{n.task}</h3>
                  <small className="muted">
                    {available[n.provider].includes(n.slot)
                      ? 'Kunci tersedia'
                      : 'Kunci belum tersedia / vault terkunci'}
                  </small>
                  <p>{n.model}</p>
                  <span>
                    Prioritas {n.priority}
                    <SlidersHorizontal size={13} />
                  </span>
                </button>
              ))}
          </div>
        </>
      )}
      {tab === 'queue' && (
        <>
          <div className="section-title">
            <h3>Tugas memori</h3>
            <Button
              variant="secondary"
              disabled={busy || !jobs.some((j) => j.status === 'pending')}
              onClick={() => void run(() => drainQueue(settings))}
            >
              <Play size={15} />
              Proses antrean
            </Button>
          </div>
          {jobs.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tugas / sesi</th>
                    <th>Provider</th>
                    <th>Putaran</th>
                    <th>Status</th>
                    <th>Percobaan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .map((j) => (
                      <tr key={j.id}>
                        <td>
                          <strong>{j.task}</strong>
                          <small>{sessions.find((s) => s.id === j.sessionId)?.title}</small>
                          {j.error && (
                            <details>
                              <summary className="danger-text small">Detail</summary>
                              <p className="small">{j.error}</p>
                            </details>
                          )}
                        </td>
                        <td>{PROVIDER_NAMES[j.provider]}</td>
                        <td>{j.round}</td>
                        <td>
                          <Badge
                            tone={j.status === 'failed' ? 'amber' : j.status === 'complete' ? 'green' : ''}
                          >
                            {j.status}
                          </Badge>
                        </td>
                        <td>{j.attempts}</td>
                        <td>
                          {['pending', 'working'].includes(j.status) && (
                            <Button variant="ghost" onClick={() => void run(() => cancelJob(j))}>
                              Batalkan tugas
                            </Button>
                          )}
                          {j.status === 'failed' && (
                            <Button
                              variant="ghost"
                              disabled={busy}
                              onClick={() => void run(() => retryJob(j, settings))}
                            >
                              <RotateCcw size={14} />
                              Ulangi
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<CheckCircle2 size={29} />}
              title="Tidak ada pekerjaan tertunda"
              description="Tugas akan muncul ketika jadwal memori terpenuhi. Tidak ada API yang dipanggil hanya untuk mengisi monitor."
            />
          )}
        </>
      )}
      {tab === 'logs' && (
        <>
          <div className="toolbar">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Cari tugas, model, atau kesalahan…"
            />
            <Badge>{failures.length} kegagalan tercatat</Badge>
          </div>
          {logs.length ? (
            <div className="request-logs">
              {logs
                .filter((l) =>
                  `${l.task} ${l.model} ${l.error ?? ''}`.toLowerCase().includes(search.toLowerCase()),
                )
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .slice(0, 300)
                .map((l) => (
                  <details key={l.id}>
                    <summary>
                      <span className={`log-status ${l.status}`}>
                        {l.status === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                      </span>
                      <span>
                        <strong>{l.task}</strong>
                        <small>{l.model}</small>
                      </span>
                      <Badge>{l.durationMs} ms</Badge>
                      <time>{new Date(l.createdAt).toLocaleString('id-ID')}</time>
                    </summary>
                    <div>
                      <p>{l.error ? redact(l.error) : 'Respons provider berhasil diproses.'}</p>
                      <small>
                        Sesi: {sessions.find((s) => s.id === l.sessionId)?.title} · Stage:{' '}
                        {l.stage
                          ? `T${l.stage}`
                          : nodes.find((n) => n.id === l.nodeId)?.slot
                            ? `T${nodes.find((n) => n.id === l.nodeId)!.slot}`
                            : '—'}{' '}
                        · Percobaan ke-{l.attempt + 1}
                      </small>
                      <p className="small muted">
                        Log tidak menyimpan kunci, header otorisasi, atau isi prompt.
                      </p>
                    </div>
                  </details>
                ))}
            </div>
          ) : (
            <EmptyState
              icon={<Search size={27} />}
              title="Belum ada permintaan"
              description="Diagnostik diisi oleh aktivitas nyata. Konfigurasikan provider lalu kirim pesan untuk melihat hasil."
            />
          )}
        </>
      )}
      {editing && <NodeEditor node={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}
