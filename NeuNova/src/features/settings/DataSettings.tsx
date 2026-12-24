import { useState } from 'react';
import { Download, Upload, HardDrive, ShieldCheck, Database, Archive, CheckCircle2 } from 'lucide-react';
import { Button, useAction, Badge, Switch } from '../../components/common/ui';
import { exportPackage, makeFullPackage, makeSessionPackage } from '../../import-export/packages';
import { ImportDialog } from '../../components/dialogs/ImportDialog';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
export function DataSettings() {
  const [importing, setImporting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [storage, setStorage] = useState('');
  const { run, busy } = useAction();
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const { data: backups } = useLiveQuery(() => repo.all('backups'), [], []);
  return (
    <div className="settings-section">
      <div className="section-intro">
        <div className="eyebrow">DUNIAMU, DI TANGANMU</div>
        <h2>Data & cadangan</h2>
        <p>Cadangan lokal membuat cerita tetap aman. Tidak ada sinkronisasi otomatis ke cloud.</p>
      </div>
      <div className="backup-options">
        <section className="settings-block">
          <Database size={26} />
          <h3>Cadangan lengkap</h3>
          <p>Semua sesi, karakter, lore, memori, riwayat, dan preferensi. Kunci API tidak disertakan.</p>
          <Button
            disabled={busy}
            onClick={() =>
              void run(
                async () => exportPackage(await makeFullPackage()),
                'Cadangan dibuat. Simpan file di tempat aman.',
              )
            }
          >
            <Download size={16} />
            Ekspor semua data
          </Button>
        </section>
        <section className="settings-block">
          <Archive size={26} />
          <h3>Pulihkan dari file</h3>
          <p>Periksa isi sebelum mengimpor. Sesi mendapat ID baru agar data yang ada tidak tertimpa.</p>
          <Button variant="secondary" onClick={() => setImporting(true)}>
            <Upload size={16} />
            Impor cadangan
          </Button>
        </section>
      </div>
      <section className="settings-block">
        <h3>Cadangan sesi terpilih</h3>
        {sessions.length ? (
          sessions.map((s) => (
            <Switch
              key={s.id}
              label={s.title}
              description={`${s.completedRounds} putaran · ${s.status === 'active' ? 'Aktif' : 'Arsip'}`}
              checked={selected.includes(s.id)}
              onChange={(value) =>
                setSelected(value ? [...selected, s.id] : selected.filter((id) => id !== s.id))
              }
            />
          ))
        ) : (
          <p className="muted">Belum ada sesi untuk dicadangkan.</p>
        )}
        <Button
          variant="secondary"
          disabled={!selected.length || busy}
          onClick={() =>
            void run(async () => {
              for (const id of selected) await exportPackage(await makeSessionPackage(id));
            }, 'Sesi terpilih diekspor.')
          }
        >
          <Download size={16} />
          Ekspor {selected.length || ''} sesi terpilih
        </Button>
      </section>
      <section className="settings-block">
        <h3>
          <HardDrive size={18} />
          Penyimpanan perangkat
        </h3>
        <p className="muted small">
          Browser dapat menghapus data situs saat ruang habis atau data penjelajahan dibersihkan. Mode
          penyamaran tidak cocok untuk penyimpanan jangka panjang.
        </p>
        <div className="inline-actions">
          <Button
            variant="secondary"
            onClick={() =>
              void run(async () => {
                if (!navigator.storage)
                  throw new Error('Informasi penyimpanan tidak tersedia pada platform ini.');
                const estimate = await navigator.storage.estimate();
                const persisted = await navigator.storage.persisted();
                setStorage(
                  `${((estimate.usage ?? 0) / 1048576).toFixed(2)} MB digunakan dari perkiraan kuota ${((estimate.quota ?? 0) / 1073741824).toFixed(1)} GB. Persisten: ${persisted ? 'ya' : 'belum'}.`,
                );
              })
            }
          >
            Periksa penyimpanan
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              void run(async () => {
                if (!navigator.storage?.persist) throw new Error('Permintaan persistensi tidak didukung.');
                const granted = await navigator.storage.persist();
                setStorage(
                  granted
                    ? 'Browser mengizinkan penyimpanan persisten.'
                    : 'Browser belum memberi izin persistensi. Buat cadangan secara rutin.',
                );
              })
            }
          >
            <ShieldCheck size={16} />
            Minta persistensi
          </Button>
        </div>
        {storage && <p className="info-note">{storage}</p>}
      </section>
      <section className="settings-block">
        <h3>Ekspor terakhir</h3>
        {backups
          .filter((b) => b.type !== 'checkpoint')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 10)
          .map((b) => (
            <div className="data-log-row" key={b.id}>
              <CheckCircle2 size={15} />
              <span>
                {b.name}
                <small>{new Date(b.createdAt).toLocaleString('id-ID')}</small>
              </span>
              <Badge>{(b.size / 1024).toFixed(0)} KB</Badge>
            </div>
          ))}
        {!backups.length && (
          <p className="small muted">
            File cadangan yang dibuat akan dicatat di sini. Catatan ini tidak menyimpan isi file.
          </p>
        )}
      </section>
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </div>
  );
}
