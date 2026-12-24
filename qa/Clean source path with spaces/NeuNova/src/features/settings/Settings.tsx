import {
  UserRound,
  Palette,
  KeyRound,
  SlidersHorizontal,
  Database,
  Shield,
  Info,
  ArrowUpRight,
} from 'lucide-react';
import { useRoute, navigate } from '../../app/router';
import { PageHeading, Badge, Button } from '../../components/common/ui';
import { NovaMark } from '../../components/common/Brand';
import { ProfileEditor } from './ProfileEditor';
import { ProviderSettings } from './ProviderSettings';
import { AppearanceSettings } from './AppearanceSettings';
import { AdvancedSettings } from './AdvancedSettings';
import { DataSettings } from './DataSettings';
export default function Settings() {
  const { params } = useRoute();
  const tab = params.get('tab') ?? 'profile';
  const tabs = [
    { id: 'profile', label: 'Profil & identitas', icon: UserRound },
    { id: 'appearance', label: 'Tampilan', icon: Palette },
    { id: 'providers', label: 'Provider AI', icon: KeyRound },
    { id: 'advanced', label: 'Mesin & konfigurasi', icon: SlidersHorizontal },
    { id: 'data', label: 'Data & cadangan', icon: Database },
    { id: 'privacy', label: 'Privasi & keamanan', icon: Shield },
    { id: 'about', label: 'Tentang NeuNova', icon: Info },
  ];
  return (
    <div className="page settings-page">
      <PageHeading
        eyebrow="SESUAI CARA KAMU BERCERITA"
        title="Pengaturan"
        description="Kendali penuh atas pengalaman, kecerdasan, dan data milikmu."
      />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Bagian pengaturan">
          {tabs.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'selected' : ''}
              onClick={() => navigate(`/settings?tab=${t.id}`)}
            >
              <t.icon size={18} />
              {t.label}
              {t.id === 'providers' && <span className="nav-dot" />}
            </button>
          ))}
          <div className="settings-version">
            <NovaMark size={24} />
            <span>
              NeuNova<small>v0.1.0 · Desktop alpha</small>
            </span>
          </div>
        </nav>
        <div className="settings-content">
          {tab === 'profile' && <ProfileEditor />}
          {tab === 'appearance' && <AppearanceSettings />}
          {tab === 'providers' && <ProviderSettings />}
          {tab === 'advanced' && <AdvancedSettings />}
          {tab === 'data' && <DataSettings />}
          {tab === 'privacy' && (
            <div className="settings-section privacy-copy">
              <div className="section-intro">
                <div className="eyebrow">PRIVASI BUKAN FITUR TAMBAHAN</div>
                <h2>Duniamu tetap milikmu.</h2>
                <p>Berikut yang benar-benar terjadi pada data di NeuNova.</p>
              </div>
              <section className="settings-block">
                <h3>
                  <Shield size={19} />
                  Lokal, bukan tersembunyi di cloud
                </h3>
                <p>
                  Sesi, pesan, karakter, lore, memori, dan pengaturan disimpan di perangkat: IndexedDB di
                  browser, SQLite di Android. Tidak ada akun NeuNova, database cloud, atau telemetri
                  tersembunyi.
                </p>
              </section>
              <section className="settings-block">
                <h3>
                  <ArrowUpRight size={19} />
                  Yang dikirim ketika AI digunakan
                </h3>
                <p>
                  Permintaan langsung ke Gemini, OpenRouter, atau Groq membawa konteks yang dipilih: aturan,
                  karakter, profil relevan, bagian lore, memori, dan pesan terkini. Provider memproses data
                  menurut kebijakan mereka. Lokal tidak berarti pemrosesan AI berjalan offline.
                </p>
                <p>
                  Kamu dapat memeriksa konteks di sesi sebelum mengirim pesan. Kunci hanya dikirim ke endpoint
                  tetap provider terkait, bukan ke server NeuNova.
                </p>
              </section>
              <section className="settings-block">
                <h3>
                  <KeyRound size={19} />
                  Perlindungan kunci yang jujur
                </h3>
                <p>
                  Browser menggunakan kunci di memori secara default. Vault kata sandi opsional mengenkripsi
                  kunci, tetapi tidak bisa melindungi dari skrip berbahaya di origin yang sama atau perangkat
                  yang disusupi. Android memakai AES-GCM dengan kunci yang dibuat di Android Keystore;
                  dukungan hardware bergantung perangkat.
                </p>
              </section>
              <section className="settings-block">
                <h3>
                  <Database size={19} />
                  File impor dan cadangan
                </h3>
                <p>
                  Format JSON berversi diperiksa dengan batas ukuran dan skema. Tidak ada skrip atau arsip
                  yang dieksekusi. Kunci tidak ada di cadangan normal. Isi cerita di cadangan tidak
                  dienkripsi; simpan file di tempat yang kamu percaya.
                </p>
              </section>
              <Button variant="secondary" onClick={() => navigate('/settings?tab=data')}>
                Kelola cadangan
                <ArrowUpRight size={16} />
              </Button>
            </div>
          )}
          {tab === 'about' && (
            <div className="about-panel">
              <NovaMark size={90} orbit />
              <h2>NeuNova</h2>
              <p className="about-tagline">
                A complex intelligence ecosystem.
                <br />A natural storytelling experience.
              </p>
              <Badge>0.1.0-alpha.1 · Desktop trial</Badge>
              <p>
                Dibangun untuk dunia yang terus hidup, karakter yang berkembang, dan cerita yang sepenuhnya
                milik pemain.
              </p>
              <div className="about-facts">
                <span>React + TypeScript</span>
                <span>Local-first</span>
                <span>Capacitor Android</span>
              </div>
              <p className="small muted">
                Versi uji coba, bukan klaim rilis produksi. Validasi AI memerlukan kunci milikmu. Integrasi
                Android memerlukan build dan pengujian perangkat. Lisensi proyek menunggu keputusan pemilik.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
