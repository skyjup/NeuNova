import { useEffect, useState } from 'react';
import {
  KeyRound,
  Link2,
  Zap,
  CheckCircle2,
  Eye,
  EyeOff,
  Trash2,
  Save,
  LockKeyhole,
  UnlockKeyhole,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../app/store';
import { saveSettings } from '../../app/bootstrap';
import { PROVIDERS, PROVIDER_NAMES, PROVIDER_ROLES } from '../../types/defaults';
import type { Provider, Session } from '../../types/domain';
import { Button, Badge, Field, Switch, ErrorNote, useAction, IconButton } from '../../components/common/ui';
import { vault } from '../../core/security/vault';
import { testProvider } from '../../monitoring/service';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo, putOp } from '../../database/repositories/repository';
import { updateSession } from '../../sessions/service';
import { BulkApiImport } from './BulkApiImport';
import { useStageCredentials } from '../../hooks/useStageCredentials';
import { confirmAction } from '../../components/dialogs/Modal';
function ProviderCard({ provider, session }: { provider: Provider; session?: Session }) {
  const settings = useApp((s) => s.settings);
  const config = session?.aiOverrides?.[provider] ?? settings.providers[provider];
  const [stage, setStage] = useState(1);
  const { available, tick } = useStageCredentials();
  const { data: nodes } = useLiveQuery(() => repo.all('node_configs'), [], []);
  const stageChoices = [
    ...new Set([
      1,
      ...nodes.filter((n) => n.provider === provider).map((n) => n.slot),
      ...available[provider],
    ]),
  ].sort((a, b) => a - b);
  const [model, setModel] = useState(config.model);
  const [fallback, setFallback] = useState(config.fallbackModels.join(', '));
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [hasOverride, setHasOverride] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [diagnostic, setDiagnostic] = useState('');
  const { run, busy, error } = useAction();
  const { data: status } = useLiveQuery(
    () => repo.get('api_providers', `provider-${provider}`),
    [provider],
    undefined,
  );
  useEffect(() => {
    let alive = true;
    void vault
      .getStage(provider, stage, session?.id)
      .then((k) => {
        if (alive) setConfigured(!!k);
      })
      .catch(() => {
        if (alive) setConfigured(false);
      });
    void (session ? vault.hasOwn(provider, session.id) : vault.getStage(provider, stage).then(Boolean))
      .then((v) => {
        if (alive) setHasOverride(v);
      })
      .catch(() => {
        if (alive) setHasOverride(false);
      });
    return () => {
      alive = false;
    };
  }, [provider, session?.id, stage, diagnostic, tick]);
  useEffect(() => {
    setModel(config.model);
    setFallback(config.fallbackModels.join(', '));
  }, [config.model, config.fallbackModels.join(', ')]);
  const persistModel = async () => {
    const next = {
      ...config,
      model: model.trim(),
      fallbackModels: fallback
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    if (!next.model) throw new Error('ID model harus diisi.');
    if (session)
      await updateSession(session.id, {
        aiOverrides: {
          gemini: undefined,
          openrouter: undefined,
          groq: undefined,
          ...session.aiOverrides,
          [provider]: next,
        },
      });
    else {
      const old = settings.providers[provider].model;
      await saveSettings({
        ...useApp.getState().settings,
        providers: { ...useApp.getState().settings.providers, [provider]: next },
      });
      const nodes = await repo.all('node_configs');
      await repo.transaction(
        nodes
          .filter((n) => n.provider === provider && n.model === old)
          .map((n) => putOp('node_configs', { ...n, model: next.model })),
      );
    }
    if (key.trim()) {
      if (session) await vault.set(provider, key, session.id);
      else await vault.setStage(provider, stage, key);
      setKey('');
      setConfigured(true);
      setHasOverride(true);
    }
  };
  return (
    <section className={`provider-card provider-${provider}`}>
      <div className="provider-card-heading">
        <span className={`provider-logo ${provider}`}>
          {provider === 'gemini' ? '✦' : provider === 'openrouter' ? '⇄' : 'g'}
        </span>
        <div>
          <h3>
            {PROVIDER_NAMES[provider]}
            <span>T{stage}</span>
          </h3>
          <p>{PROVIDER_ROLES[provider]}</p>
        </div>
        <Badge tone={configured ? 'green' : ''}>{configured ? 'Kunci tersedia' : 'Belum terhubung'}</Badge>
      </div>
      <div className="provider-form">
        <Field label="Stage untuk pengujian">
          <select
            aria-label="Stage untuk pengujian"
            value={stage}
            onChange={(e) => {
              setStage(Number(e.target.value));
              setDiagnostic('');
            }}
          >
            {stageChoices.map((n) => (
              <option key={n} value={n}>
                T{n}
                {available[provider].includes(n) ? ' · kunci tersedia' : ''}
              </option>
            ))}
          </select>
        </Field>
        <details className="single-api-key">
          <summary>
            {session ? 'Override kunci khusus sesi (opsional)' : 'Ubah satu kunci saja (opsional)'}
          </summary>
          <Field
            label={session ? 'Kunci API khusus sesi (opsional)' : `Kunci API T${stage}`}
            hint={
              session && !hasOverride
                ? 'Mengikuti kunci per stage jika override sesi tidak diisi.'
                : configured
                  ? 'Kunci disembunyikan. Isi hanya untuk mengganti.'
                  : 'Kunci tidak dikirim sebelum kamu menjalankan tes atau percakapan.'
            }
          >
            <div className="input-with-action">
              <input
                aria-label={session ? 'Kunci API khusus sesi (opsional)' : `Kunci API T${stage}`}
                type={show ? 'text' : 'password'}
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={configured ? '••••••••••••••••••••••••' : 'Masukkan kunci API…'}
              />
              <IconButton
                label={show ? 'Sembunyikan kunci' : 'Tampilkan kunci'}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </IconButton>
            </div>
          </Field>
        </details>
        <div className="form-grid">
          <Field label="ID model" hint="Nama awal belum menjamin ketersediaan; uji dengan akunmu.">
            <input
              list={`models-${provider}`}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              maxLength={160}
            />
            <datalist id={`models-${provider}`}>
              {(models.length ? models : (status?.modelIds ?? [])).map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
          <Field label="Model pengganti" hint="Opsional, pisahkan koma. Hanya provider yang sama.">
            <input
              value={fallback}
              onChange={(e) => setFallback(e.target.value)}
              placeholder="model-fallback"
            />
          </Field>
        </div>
        <ErrorNote error={error} />
        {diagnostic && (
          <div className="success-note">
            <CheckCircle2 size={16} />
            {diagnostic}
          </div>
        )}
        {status?.testedAt && (
          <p className="small muted">
            Tes terakhir {status.stage ? `T${status.stage}` : 'legacy'}:{' '}
            {new Date(status.testedAt).toLocaleString('id-ID')} ·{' '}
            {status.status === 'ready'
              ? `${status.modelIds.length} model ditemukan, ${status.latency} ms`
              : status.error}
          </p>
        )}
        <div className="provider-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await persistModel();
                const result = await testProvider(provider, undefined, session?.id, stage);
                setModels(result.models);
                setDiagnostic(
                  `T${stage}: ${result.models.length} model tersedia. Pilih ID dari daftar model.`,
                );
              })
            }
          >
            <Link2 size={15} />
            Ambil daftar model
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await persistModel();
                const result = await testProvider(provider, model, session?.id, stage);
                setModels(result.models);
                setDiagnostic(
                  `T${stage} merespons: “${result.sample?.text.slice(0, 80)}” · ${result.latency} ms${result.sample ? ` · ${result.sample.usage.total} token${result.sample.usage.estimated ? ' (estimasi)' : ''}` : ''}`,
                );
              })
            }
          >
            <Zap size={15} />
            Uji model
          </Button>
          <Button disabled={busy} onClick={() => void run(persistModel, 'Konfigurasi provider disimpan.')}>
            <Save size={15} />
            Simpan
          </Button>
          {hasOverride && (
            <IconButton
              label={`Hapus kunci ${provider} T${stage}`}
              onClick={() =>
                void run(async () => {
                  if (
                    await confirmAction(
                      'Hapus kunci API?',
                      'Kamu dapat menambahkannya lagi kapan saja.',
                      true,
                    )
                  ) {
                    if (session) await vault.set(provider, '', session.id);
                    else await vault.removeStage(provider, stage);
                    setConfigured(!!(await vault.getStage(provider, stage, session?.id)));
                    setHasOverride(false);
                    setDiagnostic('Kunci dihapus.');
                  }
                })
              }
            >
              <Trash2 size={16} />
            </IconButton>
          )}
        </div>
      </div>
    </section>
  );
}
export function ProviderSettings({ session }: { session?: Session }) {
  const settings = useApp((s) => s.settings);
  const { run, busy, error } = useAction();
  const [password, setPassword] = useState('');
  const [vaultTick, setVaultTick] = useState(0);
  const [, setVaultState] = useState(0);
  useEffect(() => {
    const refresh = () => setVaultState((n) => n + 1);
    window.addEventListener('neunova:vault-change', refresh);
    return () => window.removeEventListener('neunova:vault-change', refresh);
  }, []);
  return (
    <div className="settings-section">
      <div className="section-intro">
        <div className="eyebrow">TIGA PERAN, SATU CERITA</div>
        <h2>{session ? 'Provider untuk sesi ini' : 'Hubungkan kecerdasan pilihanmu'}</h2>
        <p>
          Gemini menulis. OpenRouter merawat memori. Groq memahami konteks. Hanya tugas yang dibutuhkan yang
          dijalankan.
        </p>
      </div>
      {!session && <BulkApiImport />}
      {!session && (
        <Switch
          checked={settings.consent}
          onChange={(value) => void run(() => saveSettings({ ...settings, consent: value }))}
          label="Izinkan permintaan ke provider AI"
          description="Konteks terpilih, profil yang relevan, lore, dan memori dikirim langsung ke provider. Tidak ada server NeuNova di antaranya."
        />
      )}
      <div className="info-note">
        <ShieldAlert size={19} />
        <div>
          {vault.native
            ? 'Kunci di Android dienkripsi dengan kunci AES-GCM yang dibuat di Android Keystore.'
            : 'Di browser, kunci hanya bertahan selama aplikasi terbuka kecuali kamu mengaktifkan vault terenkripsi di bawah. Penyimpanan browser tidak setara Android Keystore.'}
          <br />
          <small>
            Tes model melakukan permintaan nyata dan dapat memakai kuota provider. ID default dapat tidak
            tersedia.
          </small>
        </div>
      </div>
      {session ? (
        PROVIDERS.map((p) => <ProviderCard key={`${p}-${vaultTick}`} provider={p} session={session} />)
      ) : (
        <details className="provider-advanced">
          <summary>Model, pengujian & pengaturan per provider</summary>
          <p className="small muted">
            Opsional. Pilih satu stage untuk uji nyata; menyimpan JSON saja tidak menjalankan 39 permintaan.
          </p>
          {PROVIDERS.map((p) => (
            <ProviderCard key={`${p}-${vaultTick}`} provider={p} />
          ))}
        </details>
      )}
      {!vault.native && !session && (
        <section className="settings-block">
          <h3>
            <LockKeyhole size={18} />
            Vault browser
          </h3>
          <p className="muted small">
            AES-256-GCM + PBKDF2. Kata sandi tidak disimpan. Buka lagi setelah memuat ulang. Tidak melindungi
            dari XSS atau perangkat yang telah disusupi. Jika lupa kata sandi, kunci tidak dapat dipulihkan.
          </p>
          <Field
            label={
              vault.hasEncrypted() && !vault.unlocked()
                ? 'Kata sandi vault'
                : 'Kata sandi baru (minimal 12 karakter)'
            }
          >
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kata sandi vault lokal…"
            />
          </Field>
          <div className="inline-actions">
            {vault.hasEncrypted() && !vault.unlocked() ? (
              <Button
                disabled={busy || !password}
                onClick={() =>
                  void run(async () => {
                    await vault.unlock(password);
                    setPassword('');
                    setVaultTick((n) => n + 1);
                  }, 'Vault terbuka.')
                }
              >
                <UnlockKeyhole size={16} />
                Buka vault
              </Button>
            ) : (
              <Button
                disabled={busy || password.length < 12}
                onClick={() =>
                  void run(async () => {
                    await vault.enableEncryption(password);
                    setPassword('');
                    setVaultTick((n) => n + 1);
                  }, 'Kunci tersimpan dalam vault terenkripsi.')
                }
              >
                <KeyRound size={16} />
                {vault.unlocked() ? 'Ganti kata sandi' : 'Aktifkan penyimpanan terenkripsi'}
              </Button>
            )}
            {vault.unlocked() && (
              <Button
                variant="secondary"
                onClick={() => {
                  vault.lock();
                  setVaultTick((n) => n + 1);
                }}
              >
                Kunci vault
              </Button>
            )}
            {vault.hasEncrypted() && (
              <Button
                variant="ghost"
                onClick={() =>
                  void run(async () => {
                    if (
                      await confirmAction(
                        'Hapus vault terenkripsi?',
                        'Semua kunci browser yang tersimpan akan hilang. Data cerita tetap aman.',
                        true,
                      )
                    ) {
                      await vault.clearEncrypted();
                      setVaultTick((n) => n + 1);
                    }
                  })
                }
              >
                Hapus vault
              </Button>
            )}
          </div>
          <ErrorNote error={error} />
        </section>
      )}
    </div>
  );
}
