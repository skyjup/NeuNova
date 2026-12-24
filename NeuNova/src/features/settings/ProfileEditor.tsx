import { useRef, useState } from 'react';
import { Camera, Save, UserRound } from 'lucide-react';
import { useApp } from '../../app/store';
import { saveProfile } from '../../app/bootstrap';
import { ProfileSchema, type Profile, type Session, stamp } from '../../types/domain';
import { Button, Field, ErrorNote, Switch, useAction } from '../../components/common/ui';
import { repo } from '../../database/repositories/repository';
import { safeImage } from '../../import-export/packages';
export function ProfileEditor({
  session,
  initial,
  initialUseGlobal = false,
  onSaved,
}: {
  session?: Session;
  initial?: Profile;
  initialUseGlobal?: boolean;
  onSaved?: () => void;
}) {
  const global = useApp((s) => s.profile);
  const [profile, setProfile] = useState(initial ?? { ...global });
  const [useGlobal, setUseGlobal] = useState(initialUseGlobal);
  const [metadata, setMetadata] = useState(JSON.stringify((initial ?? global).metadata, null, 2));
  const input = useRef<HTMLInputElement>(null);
  const { run, busy, error } = useAction();
  const set = (key: keyof Profile, value: string) => setProfile((p) => ({ ...p, [key]: value }));
  return (
    <div className="settings-section">
      <div className="section-intro">
        <div className="eyebrow">{session ? 'IDENTITAS PEMAIN SESI INI' : 'SIAPA DIRIMU DI DUNIA INI?'}</div>
        <h2>{session ? 'Sebuah identitas untuk cerita ini' : 'Profil penjelajah'}</h2>
        <p>
          {session
            ? 'Perubahan profil sesi tidak mengubah profil globalmu.'
            : 'Identitas awal saat membuat cerita baru. Informasi pribadi bersifat opsional.'}
        </p>
      </div>
      <div className="profile-editor-avatar">
        <span className="avatar extra-large">
          {profile.avatar ? (
            <img src={safeImage(profile.avatar)} alt="Avatar pemain" />
          ) : (
            profile.name[0] || <UserRound size={28} />
          )}
        </span>
        <div>
          <Button variant="secondary" onClick={() => input.current?.click()}>
            <Camera size={15} />
            Ganti avatar
          </Button>
          {profile.avatar && (
            <button className="text-link small" onClick={() => set('avatar', '')}>
              Hapus avatar
            </button>
          )}
          <small>PNG, JPEG, WebP · maks. 200 KB</small>
        </div>
      </div>
      <input
        hidden
        type="file"
        ref={input}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file)
            void run(async () => {
              if (file.size > 200000) throw new Error('Avatar maksimum 200 KB.');
              const value = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = reject;
                reader.readAsDataURL(file);
              });
              set('avatar', value);
            });
        }}
      />
      <div className="form-grid">
        <Field label="Nama tampilan" className="full-width">
          <input maxLength={80} value={profile.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Usia (opsional)">
          <input
            value={profile.age}
            maxLength={20}
            onChange={(e) => set('age', e.target.value)}
            placeholder="Boleh dikosongkan"
          />
        </Field>
        <div className="form-grid">
          <Field label="Tinggi (opsional)">
            <input
              value={profile.height}
              maxLength={30}
              onChange={(e) => set('height', e.target.value)}
              placeholder="170 cm"
            />
          </Field>
          <Field label="Berat (opsional)">
            <input
              value={profile.weight}
              maxLength={30}
              onChange={(e) => set('weight', e.target.value)}
              placeholder="60 kg"
            />
          </Field>
        </div>
        <Field
          label="Tentang identitas ini"
          className="full-width"
          hint={`${profile.description.length} / 750 karakter`}
        >
          <textarea
            rows={5}
            maxLength={750}
            value={profile.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Detail yang penting untuk karakter yang kamu perankan…"
          />
        </Field>
      </div>
      <details className="settings-block">
        <summary>Metadata identitas (opsional)</summary>
        <Field
          label="Metadata profil JSON"
          hint="Pasangan teks, misalnya pronouns atau language. Hanya yang relevan dipilih ke konteks."
        >
          <textarea rows={4} value={metadata} onChange={(e) => setMetadata(e.target.value)} />
        </Field>
      </details>
      {session && (
        <>
          <Switch
            checked={useGlobal}
            onChange={setUseGlobal}
            label="Gunakan profil global saat membangun konteks"
            description="Jika aktif, konteks selalu membaca profil global terbaru. Salinan profil sesi tetap tersimpan."
          />
          <Button variant="ghost" onClick={() => setProfile(structuredClone(global))}>
            Salin ulang dari profil global
          </Button>
        </>
      )}
      <ErrorNote error={error} />
      <div className="settings-save">
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const data = ProfileSchema.parse({ ...profile, metadata: JSON.parse(metadata) as unknown });
              if (!data.name.trim()) throw new Error('Nama tampilan wajib diisi.');
              if (session) {
                const previous = (await repo.forSession('session_profiles', session.id))[0];
                await repo.put('session_profiles', {
                  ...(previous ?? stamp()),
                  sessionId: session.id,
                  data,
                  useGlobal,
                });
              } else await saveProfile(data);
              onSaved?.();
            }, 'Profil berhasil disimpan.')
          }
        >
          <Save size={16} />
          Simpan identitas
        </Button>
      </div>
    </div>
  );
}
