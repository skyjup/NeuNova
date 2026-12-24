import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Download,
  Trash2,
  ChartNoAxesCombined,
  Hash,
} from 'lucide-react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import { Button, PageHeading, Badge, EmptyState, number, useAction } from '../../components/common/ui';
import { PROVIDER_NAMES } from '../../types/defaults';
import { confirmAction } from '../../components/dialogs/Modal';
import { downloadText } from '../../import-export/packages';
export default function Tokens() {
  const [provider, setProvider] = useState('all');
  const [model, setModel] = useState('all');
  const [sessionId, setSessionId] = useState('all');
  const [period, setPeriod] = useState('30');
  const { run } = useAction();
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const { data: all } = useLiveQuery(
    async () =>
      (
        await Promise.all((await repo.all('sessions')).map((s) => repo.forSession('token_usage', s.id)))
      ).flat(),
    [],
    [],
  );
  const from = period === 'all' ? 0 : Date.now() - Number(period) * 86400000;
  const values = all.filter(
    (u) =>
      (provider === 'all' || u.provider === provider) &&
      (model === 'all' || u.model === model) &&
      (sessionId === 'all' || u.sessionId === sessionId) &&
      Date.parse(u.createdAt) >= from,
  );
  const input = values.reduce((n, u) => n + u.input, 0),
    output = values.reduce((n, u) => n + u.output, 0),
    total = values.reduce((n, u) => n + u.total, 0);
  const estimated = values.some((u) => u.estimated);
  const costs = values.filter((u) => u.cost !== undefined);
  const sumCost = costs.reduce((n, u) => n + (u.cost ?? 0), 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.now() - (6 - i) * 86400000);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      label: date.toLocaleDateString('id-ID', { weekday: 'short' }),
      total: values.filter((v) => v.createdAt.startsWith(key)).reduce((n, v) => n + v.total, 0),
    };
  });
  const max = Math.max(1, ...days.map((d) => d.total));
  const grouped = (field: 'provider' | 'model' | 'sessionId') => {
    const map = new Map<string, number>();
    values.forEach((v) => map.set(v[field], (map.get(v[field]) ?? 0) + v.total));
    return [...map].sort((a, b) => b[1] - a[1]);
  };
  return (
    <div className="page token-page">
      <PageHeading
        eyebrow="PAHAMI JEJAK KECERDASANMU"
        title="Token Monitor"
        description="Penggunaan yang transparan. Angka aktual ketika tersedia, estimasi ketika tidak."
        actions={
          <Button
            variant="secondary"
            disabled={!values.length}
            onClick={() => {
              const columns = [
                'createdAt',
                'provider',
                'stage',
                'model',
                'sessionId',
                'task',
                'input',
                'output',
                'total',
                'cached',
                'estimated',
                'cost',
                'costType',
                'durationMs',
              ] as const;
              const csv = [
                columns.join(','),
                ...values.map((v) =>
                  columns
                    .map(
                      (k) =>
                        `"${String(v[k] ?? '')
                          .replaceAll('"', '""')
                          .replace(/^[=+@-]/, "'$&")}"`,
                    )
                    .join(','),
                ),
              ].join('\n');
              void run(() => downloadText('neunova-usage.csv', csv, 'text/csv;charset=utf-8'));
            }}
          >
            <Download size={16} />
            Ekspor CSV
          </Button>
        }
      />
      <div className="usage-filters">
        <select aria-label="Filter tanggal token" value={period} onChange={(e) => setPeriod(e.target.value)}>
          <option value="7">7 hari terakhir</option>
          <option value="30">30 hari terakhir</option>
          <option value="all">Semua waktu</option>
        </select>
        <select
          aria-label="Filter provider token"
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
        >
          <option value="all">Semua provider</option>
          {Object.entries(PROVIDER_NAMES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select aria-label="Filter model token" value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="all">Semua model</option>
          {[...new Set(all.map((v) => v.model))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label="Filter sesi token"
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
        >
          <option value="all">Semua sesi</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>
      <div className="monitor-stats">
        <div>
          <span>
            <Hash size={16} />
            Total token
          </span>
          <strong>{number(total)}</strong>
          <p>
            {values.length} permintaan berhasil{estimated ? ' · termasuk estimasi' : ''}
          </p>
        </div>
        <div>
          <span>
            <ArrowDownLeft size={16} />
            Input
          </span>
          <strong>{number(input)}</strong>
          <p>{number(values.reduce((n, u) => n + u.cached, 0))} token cache dilaporkan</p>
        </div>
        <div>
          <span>
            <ArrowUpRight size={16} />
            Output
          </span>
          <strong>{number(output)}</strong>
          <p>Termasuk reasoning bila dilaporkan</p>
        </div>
        <div>
          <span>
            <Coins size={16} />
            Biaya tersedia
          </span>
          <strong>{costs.length ? `$${sumCost.toFixed(4)}` : '—'}</strong>
          <p>
            {costs.length
              ? `${costs.length}/${values.length} permintaan memiliki data biaya`
              : 'Tidak mengasumsikan harga model'}
          </p>
        </div>
      </div>
      <div className="usage-visuals">
        <section className="usage-chart">
          <div className="section-title">
            <h3>Ritme penggunaan</h3>
            <Badge>7 hari · UTC</Badge>
          </div>
          {values.length ? (
            <div className="bar-chart">
              {days.map((d) => (
                <div className="bar-column" key={d.key}>
                  <span>{d.total ? number(d.total) : '0'}</span>
                  <div>
                    <i style={{ height: `${(d.total / max) * 100}%` }} title={`${d.key}: ${d.total} token`} />
                  </div>
                  <small>{d.label}</small>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon={<ChartNoAxesCombined size={30} />}
              title="Grafik menunggu cerita pertamamu"
              description="Belum ada penggunaan AI pada filter ini. Tidak ada angka contoh yang ditampilkan."
            />
          )}
        </section>
        <section className="provider-distribution">
          <h3>Distribusi provider</h3>
          {grouped('provider').length ? (
            grouped('provider').map(([p, n]) => (
              <div className="distribution-row" key={p}>
                <div>
                  <span>{PROVIDER_NAMES[p as keyof typeof PROVIDER_NAMES]}</span>
                  <strong>{number(n)}</strong>
                </div>
                <div className="distribution-track">
                  <span style={{ width: `${(n / Math.max(1, total)) * 100}%` }} />
                </div>
                <small>{((n / Math.max(1, total)) * 100).toFixed(1)}% dari total token</small>
              </div>
            ))
          ) : (
            <p className="muted small">Provider yang digunakan akan muncul di sini.</p>
          )}
          <p className="small muted">
            Panggilan uji koneksi di Pengaturan ditampilkan terpisah di hasil tes, bukan sebagai aktivitas
            sesi.
          </p>
        </section>
      </div>
      {values.length > 0 && (
        <>
          <div className="usage-comparisons">
            {(['model', 'sessionId'] as const).map((key) => (
              <section key={key}>
                <h3>Perbandingan {key === 'model' ? 'model' : 'sesi'}</h3>
                {grouped(key)
                  .slice(0, 8)
                  .map(([id, n]) => (
                    <div className="comparison-row" key={id}>
                      <span>
                        {key === 'sessionId' ? (sessions.find((s) => s.id === id)?.title ?? id) : id}
                      </span>
                      <strong>{number(n)} token</strong>
                    </div>
                  ))}
              </section>
            ))}
          </div>
          <div className="section-title">
            <h3>Jejak permintaan</h3>
            <Button
              variant="ghost"
              onClick={() =>
                void run(async () => {
                  if (
                    await confirmAction(
                      'Hapus riwayat terpilih?',
                      `${values.length} rekaman penggunaan sesuai filter akan dihapus. Riwayat percakapan tidak terpengaruh.`,
                      true,
                    )
                  )
                    await repo.transaction(
                      values.map((v) => ({ type: 'delete', table: 'token_usage', id: v.id })),
                    );
                })
              }
            >
              <Trash2 size={14} />
              Hapus hasil filter
            </Button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Provider / model</th>
                  <th>Input</th>
                  <th>Output</th>
                  <th>Total</th>
                  <th>Biaya</th>
                  <th>Durasi</th>
                </tr>
              </thead>
              <tbody>
                {values
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .slice(0, 200)
                  .map((v) => (
                    <tr key={v.id}>
                      <td>
                        {new Date(v.createdAt).toLocaleString('id-ID', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                        <small>{sessions.find((s) => s.id === v.sessionId)?.title}</small>
                      </td>
                      <td>
                        {PROVIDER_NAMES[v.provider]}
                        {v.stage ? ` · T${v.stage}` : ''}
                        <small>{v.model}</small>
                      </td>
                      <td>{number(v.input)}</td>
                      <td>{number(v.output)}</td>
                      <td>
                        <strong>{number(v.total)}</strong>
                        {v.estimated && <small>Estimasi</small>}
                      </td>
                      <td>
                        {v.cost === undefined ? '—' : `$${v.cost.toFixed(5)}`}
                        <small>
                          {v.costType === 'reported'
                            ? 'Dilaporkan'
                            : v.costType === 'estimated'
                              ? 'Estimasi'
                              : 'Belum diketahui'}
                        </small>
                      </td>
                      <td>{v.durationMs} ms</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
