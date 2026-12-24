import { updateSession } from '../../sessions/service';
import { useState } from 'react';
import { Save, RotateCcw, GitBranch } from 'lucide-react';
import { useApp } from '../../app/store';
import { saveSettings } from '../../app/bootstrap';
import { Button, Field, Switch, useAction, ErrorNote } from '../../components/common/ui';
import { defaultEngine } from '../../types/defaults';
import { EngineConfigSchema, type EngineConfig, type Session } from '../../types/domain';
import { navigate } from '../../app/router';
const numericFields: { key: keyof EngineConfig; label: string; hint: string; min: number; max: number }[] = [
  {
    key: 'concurrency',
    label: 'Permintaan global bersamaan',
    hint: 'Batas nyata semua provider di runtime ini.',
    min: 1,
    max: 4,
  },
  {
    key: 'providerConcurrency',
    label: 'Batas per provider',
    hint: 'Default 1; slot node tidak sama dengan permintaan paralel.',
    min: 1,
    max: 2,
  },
  {
    key: 'contextBudget',
    label: 'Anggaran konteks',
    hint: 'Perkiraan token input + batas output. Aturan wajib tidak dipangkas.',
    min: 1500,
    max: 100000,
  },
  {
    key: 'outputBudget',
    label: 'Batas output',
    hint: 'Batas token generasi; bukan target panjang respons.',
    min: 128,
    max: 16000,
  },
  {
    key: 'recentMessages',
    label: 'Jendela percakapan',
    hint: 'Maksimum pesan terbaru sebelum seleksi anggaran.',
    min: 2,
    max: 80,
  },
  {
    key: 'timeoutMs',
    label: 'Timeout permintaan (ms)',
    hint: 'Batas per percobaan; 60.000 ms = 1 menit.',
    min: 5000,
    max: 180000,
  },
  {
    key: 'retries',
    label: 'Percobaan ulang',
    hint: 'Backoff terbatas. Tidak mengulang stream parsial.',
    min: 0,
    max: 3,
  },
  {
    key: 'longCadence',
    label: 'Jadwal memori panjang',
    hint: 'Setiap N putaran lengkap; default 5.',
    min: 1,
    max: 50,
  },
  {
    key: 'shortCadence',
    label: 'Jadwal memori pendek',
    hint: 'Setiap N pesan pengguna yang mendapat respons; default 2.',
    min: 1,
    max: 20,
  },
  {
    key: 'longCapacity',
    label: 'Kapasitas memori panjang',
    hint: 'Maksimum, bukan target. Paling banyak 20 paragraf.',
    min: 1,
    max: 20,
  },
  {
    key: 'shortCapacity',
    label: 'Kapasitas memori pendek',
    hint: 'Paling banyak 5 paragraf aktif.',
    min: 1,
    max: 5,
  },
  {
    key: 'loreLimit',
    label: 'Kapasitas lore (karakter)',
    hint: 'Batas per sesi; maksimum versi ini 54.000.',
    min: 1000,
    max: 54000,
  },
  {
    key: 'usageRetention',
    label: 'Retensi log permintaan',
    hint: 'Default 3.000 rekaman per tabel, digabung lintas sesi.',
    min: 100,
    max: 30000,
  },
  {
    key: 'versionRetention',
    label: 'Retensi versi memori',
    hint: 'Batas versi per sesi untuk riwayat otomatis.',
    min: 20,
    max: 1000,
  },
  {
    key: 'simulationMinutes',
    label: 'Menit dunia per putaran',
    hint: 'Simulasi lokal tanpa panggilan AI tambahan.',
    min: 1,
    max: 180,
  },
];
const featureLabels: Record<keyof EngineConfig['features'], [string, string]> = {
  sceneDirector: ['Pengarah adegan', 'Mengadaptasi ritme berdasarkan panjang dan bentuk percakapan.'],
  naturalizer: ['Variasi dialog', 'Menghindari pola pembuka yang sama di konteks narator.'],
  selfReview: [
    'Tinjauan respons lokal',
    'Menandai kemungkinan pelanggaran agensi pemain. Heuristik, bukan jaminan.',
  ],
  autonomy: ['Rutinitas NPC', 'Tick lokal mengikuti jadwal dan konsekuensi dunia.'],
  boundaries: ['Batas kenyamanan', 'Membawa batas konten sesi sebagai instruksi wajib.'],
  storyThreads: ['Benang cerita terbuka', 'Melacak pertanyaan dan tujuan cerita yang belum selesai.'],
  storyDice: [
    'Dadu cerita',
    'Hasil acak kriptografis, dicatat di linimasa, tanpa mengambil keputusan pemain.',
  ],
  resourceLedger: ['Inventaris naratif', 'Jumlah sumber daya otoritatif masuk ke konteks narator.'],
  checkpoints: ['Checkpoint & cabang', 'Snapshot lokal dapat dipulihkan sebagai sesi baru.'],
};
export function AdvancedSettings({ session }: { session?: Session }) {
  const settings = useApp((s) => s.settings);
  const [engine, setEngine] = useState<EngineConfig>(
    structuredClone({ ...settings.engine, ...session?.engineOverrides }),
  );
  const { run, busy, error } = useAction();
  return (
    <div className="settings-section">
      <div className="section-intro">
        <div className="eyebrow">KOMPLEKS DI DALAM. SEDERHANA DI LUAR.</div>
        <h2>{session ? 'Mesin untuk sesi ini' : 'Kendali mesin'}</h2>
        <p>
          Default sudah disiapkan untuk penggunaan wajar. Sesuaikan kapasitas dengan model dan kuota akunmu.
        </p>
      </div>
      <div className="info-note">
        <GitBranch size={19} />
        <span>
          Routing mengikuti pilihan dan jadwal. Maksimum satu generasi per sesi dan satu worker pemeliharaan
          global. Jumlah stage tidak menambah permintaan paralel. Tidak ada cache konteks khusus di aplikasi;
          token cache hanya dicatat jika dilaporkan.
        </span>
      </div>
      <Field label="Rute AI">
        <select
          value={engine.routing}
          onChange={(e) => setEngine({ ...engine, routing: e.target.value as EngineConfig['routing'] })}
        >
          <option value="t1">Gemini · narasi saja</option>
          <option value="t1-t2">Gemini + OpenRouter · memori panjang</option>
          <option value="t1-t3">Gemini + Groq · analisis pendek</option>
          <option value="t1-t2-t3">Ketiga provider · adaptif sesuai jadwal</option>
        </select>
      </Field>
      <div className="settings-block form-grid">
        {numericFields.map((f) => (
          <Field key={f.key} label={f.label} hint={f.hint}>
            <input
              type="number"
              min={f.min}
              max={f.max}
              step={1}
              value={Number(engine[f.key])}
              onChange={(e) => setEngine({ ...engine, [f.key]: +e.target.value })}
            />
          </Field>
        ))}
      </div>
      <Switch
        checked={engine.backgroundJobs}
        onChange={(value) => setEngine({ ...engine, backgroundJobs: value })}
        label="Pemeliharaan AI di latar belakang"
        description="Narasi tampil terlebih dahulu. Tugas memori dijalankan setelahnya dan tercatat di Cortex."
      />
      <div className="settings-block">
        <h3>Kapabilitas naratif</h3>
        {Object.entries(featureLabels).map(([key, [label, description]]) => (
          <Switch
            key={key}
            label={label}
            description={description}
            checked={engine.features[key as keyof EngineConfig['features']]}
            onChange={(value) => setEngine({ ...engine, features: { ...engine.features, [key]: value } })}
          />
        ))}
      </div>
      <ErrorNote error={error} />
      <div className="settings-save">
        {session && (
          <Button
            variant="secondary"
            onClick={() =>
              void run(async () => {
                await updateSession(session.id, { engineOverrides: undefined });
                setEngine(structuredClone(settings.engine));
              }, 'Sesi kembali mengikuti konfigurasi global.')
            }
          >
            Ikuti global
          </Button>
        )}
        <Button variant="ghost" onClick={() => setEngine(defaultEngine())}>
          <RotateCcw size={16} />
          Kembalikan isian default
        </Button>
        <Button variant="secondary" onClick={() => navigate('/cortex?tab=nodes')}>
          Kelola stage & node
        </Button>
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const next = EngineConfigSchema.parse(engine);
              if (next.contextBudget <= next.outputBudget + 500)
                throw new Error('Anggaran konteks harus lebih besar dari batas output + 500.');
              if (session) await updateSession(session.id, { engineOverrides: next });
              else await saveSettings({ ...useApp.getState().settings, engine: next });
            }, 'Konfigurasi mesin disimpan.')
          }
        >
          <Save size={16} />
          Simpan konfigurasi
        </Button>
      </div>
    </div>
  );
}
