import { useMemo, useState } from 'react';
import { Braces, Check, Eye, EyeOff, LockKeyhole, Save, ShieldCheck, Trash2 } from 'lucide-react';
import {
  applyStageKeys,
  createStageTemplate,
  parseStageKeys,
  stageImportSummary,
} from '../../ai/configuration/stage-import';
import { useApp } from '../../app/store';
import { vault } from '../../core/security/vault';
import { useStageCredentials } from '../../hooks/useStageCredentials';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import { PROVIDERS, PROVIDER_NAMES } from '../../types/defaults';
import { DEFAULT_STAGE_COUNT, MAX_API_JSON_BYTES, MAX_IMPORT_STAGES } from '../../types/stages';
import { Button, Badge, ErrorNote, Field, useAction } from '../../components/common/ui';
import { confirmAction } from '../../components/dialogs/Modal';
export function BulkApiImport() {
  const settings = useApp((s) => s.settings);
  const [text, setText] = useState(() => createStageTemplate(DEFAULT_STAGE_COUNT, settings.providers));
  const [count, setCount] = useState(DEFAULT_STAGE_COUNT);
  const [visible, setVisible] = useState(true);
  const [saved, setSaved] = useState('');
  const { run, busy, error } = useAction();
  const { available, error: statusError } = useStageCredentials();
  const { data: nodes } = useLiveQuery(() => repo.all('node_configs'), [], []);
  const stages = new Set(nodes.map((n) => n.slot)).size;
  const stored = PROVIDERS.reduce((n, p) => n + available[p].length, 0);
  const locked = !vault.native && vault.hasEncrypted() && !vault.unlocked();
  const parsed = useMemo(() => {
    if (!text.trim()) return {};
    try {
      return { summary: stageImportSummary(parseStageKeys(text)) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'JSON tidak valid.' };
    }
  }, [text]);
  const summary = parsed.summary;
  const replaceTemplate = async () => {
    if (
      summary?.filled &&
      !(await confirmAction(
        'Ganti isi kolom?',
        'JSON yang belum disimpan akan diganti template kosong. Kunci yang sudah tersimpan tidak dihapus.',
      ))
    )
      return;
    setText(createStageTemplate(count, settings.providers));
    setVisible(true);
    setSaved('');
  };
  return (
    <section className="bulk-api settings-block" aria-labelledby="bulk-api-title">
      <div className="bulk-api-heading">
        <div className="bulk-api-icon">
          <Braces size={24} />
        </div>
        <div>
          <div className="eyebrow">SEKALI TEMPEL · SEMUA STAGE</div>
          <h3 id="bulk-api-title">Semua API dalam satu kolom.</h3>
        </div>
        <Badge tone="green">Tanpa kunci Cortex</Badge>
      </div>
      <p className="bulk-api-lead">
        Tempel JSON berisi seluruh kunci Gemini, OpenRouter, dan Groq. Mulai dari T1–T13 (39 kunci); tambahkan
        T14, T15, dan seterusnya di <code>neuron_stages</code> kapan saja.
      </p>
      <div className="bulk-api-toolbar">
        <div className="bulk-api-template">
          <Field label="Jumlah stage template">
            <input
              aria-label="Jumlah stage template"
              type="number"
              min={1}
              max={MAX_IMPORT_STAGES}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              disabled={busy}
            />
          </Field>
          <Button
            variant="secondary"
            disabled={busy || !Number.isInteger(count) || count < 1 || count > MAX_IMPORT_STAGES}
            onClick={() => void run(replaceTemplate)}
          >
            <Braces size={15} />
            Isi template kosong
          </Button>
        </div>
        <Button variant="ghost" disabled={busy} onClick={() => setVisible((v) => !v)} aria-pressed={!visible}>
          {visible ? <EyeOff size={15} /> : <Eye size={15} />} {visible ? 'Sembunyikan isi' : 'Tampilkan isi'}
        </Button>
      </div>
      <label className="field" htmlFor="bulk-api-json">
        <span className="field-label">JSON seluruh API</span>
      </label>
      <textarea
        id="bulk-api-json"
        aria-label="JSON seluruh API"
        aria-describedby="bulk-api-help"
        className={`bulk-api-editor ${visible ? '' : 'is-concealed'}`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSaved('');
        }}
        disabled={busy}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        data-gramm="false"
        data-lpignore="true"
        maxLength={MAX_API_JSON_BYTES}
        placeholder={
          'Tempel JSON di sini…\n{"neuron_stages":[{"stage":1,"gemini":"","openrouter":"","groq":""}]}'
        }
      />
      <p id="bulk-api-help" className="small muted">
        Kolom ini tidak disimpan sebagai draf. Setelah berhasil disimpan, isinya dikosongkan. Kunci kosong dan
        stage yang tidak disebut <strong>tidak menghapus</strong> kunci lama.
      </p>
      {summary && (
        <div className="bulk-api-validation" role="status">
          <span>
            <Check size={16} />
            <strong>{summary.stages} stage</strong> terdeteksi ·{' '}
            <strong>
              {summary.filled}/{summary.stages * 3} kunci
            </strong>{' '}
            terisi
          </span>
          <div className="bulk-api-provider-counts">
            {PROVIDERS.map((p) => (
              <span key={p}>
                {PROVIDER_NAMES[p]} <b>{summary.counts[p]}</b>
              </span>
            ))}
          </div>
          {summary.architectureAdjusted && (
            <p className="small">
              Jumlah stage mengikuti isi array, bukan angka lama di architecture. T14/T15 tetap diterima.
            </p>
          )}
          {summary.duplicateValues > 0 && (
            <p className="small">
              Ada {summary.duplicateValues} nilai kunci berulang. Penggunaan kunci yang sama tidak menambah
              kuota provider.
            </p>
          )}
        </div>
      )}
      <ErrorNote error={parsed.error || error || statusError} />
      {locked && (
        <div className="info-note">
          <LockKeyhole size={18} />
          <span>Vault terkunci. Buka vault di bawah sebelum memperbarui semua kunci.</span>
        </div>
      )}
      {saved && (
        <div className="success-note" role="status">
          <Check size={17} />
          {saved}
        </div>
      )}
      <div className="bulk-api-footer">
        <span className="small muted">
          <ShieldCheck size={15} /> {stored} kunci tersedia · {stages} stage dikonfigurasi
          {locked ? ' · vault terkunci' : ''}
        </span>
        <div className="inline-actions">
          <Button
            variant="ghost"
            disabled={busy || !text}
            onClick={() => {
              setText('');
              setSaved('');
            }}
          >
            <Trash2 size={15} />
            Bersihkan kolom
          </Button>
          <Button
            disabled={busy || locked || !summary?.filled}
            onClick={() =>
              void run(async () => {
                const result = await applyStageKeys(text);
                useApp.getState().setSettings(result.settings);
                setText('');
                setVisible(false);
                setSaved(
                  `${result.summary.filled} kunci dari ${result.summary.stages} stage berhasil disimpan. Tidak ada permintaan provider yang dikirim.`,
                );
              })
            }
          >
            <Save size={16} />
            {busy ? 'Menyimpan…' : 'Simpan semua API'}
          </Button>
        </div>
      </div>
      <p className="bulk-api-security small muted">
        Kunci hanya masuk vault, bukan backup cerita atau GitHub. Di browser, aktifkan vault terenkripsi agar
        kunci bertahan setelah reload. Simpan JSON tidak menguji atau memakai kuota API.
      </p>
    </section>
  );
}
