import { useState } from 'react';
import { Save, UserRound, Fingerprint, BookOpen, MessageCircle, Shield, Sparkles } from 'lucide-react';
import { Modal } from '../components/dialogs/Modal';
import { Button, Field, ErrorNote, useAction } from '../components/common/ui';
import { schemas, stamp, now, type Character } from '../types/domain';
import { saveCharacter } from './service';
const groups = [
  {
    id: 'identity',
    label: 'Identitas',
    icon: UserRound,
    fields: ['name', 'alias', 'age', 'occupation', 'appearance'],
  },
  {
    id: 'personality',
    label: 'Kepribadian',
    icon: Fingerprint,
    fields: ['personality', 'motivations', 'goals', 'fears', 'preferences', 'behavior'],
  },
  {
    id: 'history',
    label: 'Latar & relasi',
    icon: BookOpen,
    fields: ['background', 'relationships', 'knowledge', 'secrets', 'conditions'],
  },
  { id: 'voice', label: 'Suara & aturan', icon: MessageCircle, fields: ['speechStyle', 'rules'] },
];
const labels: Record<string, string> = {
  name: 'Nama karakter',
  alias: 'Alias',
  age: 'Usia',
  occupation: 'Pekerjaan / peran',
  appearance: 'Penampilan',
  personality: 'Kepribadian multidimensi',
  motivations: 'Motivasi',
  goals: 'Tujuan',
  fears: 'Ketakutan',
  preferences: 'Preferensi & batas pribadi',
  behavior: 'Kecenderungan & kontradiksi perilaku',
  background: 'Latar belakang',
  relationships: 'Relasi yang telah terjalin',
  knowledge: 'Pengetahuan awal yang sah',
  secrets: 'Rahasia pribadi',
  conditions: 'Kondisi saat ini',
  speechStyle: 'Gaya bicara',
  rules: 'Aturan khusus karakter',
};
export function CharacterEditor({
  character,
  sessionId,
  onClose,
}: {
  character?: Character;
  sessionId?: string;
  onClose: () => void;
}) {
  const [value, setValue] = useState<Character>(
    () => character ?? schemas.characters.parse({ ...stamp(), sessionId, name: '' }),
  );
  const [tab, setTab] = useState('identity');
  const [tags, setTags] = useState(value.tags.join(', '));
  const { run, busy, error } = useAction();
  const save = () =>
    void run(async () => {
      if (!value.name.trim()) throw new Error('Nama karakter wajib diisi.');
      const c = schemas.characters.parse({
        ...value,
        name: value.name.trim(),
        tags: tags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        updatedAt: now(),
      });
      await saveCharacter(c);
      onClose();
    }, 'Karakter disimpan.');
  return (
    <Modal
      size="wide"
      title={character ? `Mengenal ${character.name}` : 'Beri imajinasi sebuah jiwa.'}
      subtitle="Satu sifat tidak cukup untuk menggambarkan seseorang."
      onClose={onClose}
    >
      <div className="editor-split">
        <nav className="editor-tabs">
          {groups.map((g) => (
            <button key={g.id} className={tab === g.id ? 'selected' : ''} onClick={() => setTab(g.id)}>
              <g.icon size={17} />
              {g.label}
            </button>
          ))}
          <div className="editor-hint">
            <Shield size={18} />
            <p>Rahasia dan pengetahuan dipisahkan agar karakter tidak serba tahu.</p>
          </div>
        </nav>
        <div className="modal-body editor-fields">
          {tab === 'identity' && (
            <div className="character-color-preview">
              <span
                className="character-avatar large"
                style={{ '--character-color': value.color } as React.CSSProperties}
              >
                {value.name[0] ?? <Sparkles size={24} />}
              </span>
              <Field label="Warna karakter">
                <input
                  type="color"
                  value={value.color}
                  onChange={(e) => setValue({ ...value, color: e.target.value })}
                />
              </Field>
            </div>
          )}
          {groups
            .find((g) => g.id === tab)!
            .fields.map((field) => (
              <Field
                key={field}
                label={labels[field]}
                hint={
                  field === 'personality'
                    ? 'Misalnya: tenang di depan orang lain, impulsif saat orang terdekat terancam.'
                    : field === 'knowledge'
                      ? 'Hanya informasi yang benar-benar sudah diketahui karakter.'
                      : undefined
                }
              >
                {['name', 'alias', 'age', 'occupation'].includes(field) ? (
                  <input
                    value={String(value[field as keyof Character] ?? '')}
                    onChange={(e) => setValue({ ...value, [field]: e.target.value })}
                    maxLength={field === 'name' ? 80 : 100}
                  />
                ) : (
                  <textarea
                    rows={4}
                    value={String(value[field as keyof Character] ?? '')}
                    onChange={(e) => setValue({ ...value, [field]: e.target.value })}
                  />
                )}
              </Field>
            ))}
          {tab === 'identity' && (
            <Field label="Tag" hint="Pisahkan dengan koma.">
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Misterius, Penjelajah, Fantasi"
              />
            </Field>
          )}
          <ErrorNote error={error} />
        </div>
      </div>
      <div className="modal-footer">
        <span className="small muted">Semua detail selain nama bersifat opsional.</span>
        <Button disabled={busy} onClick={save}>
          <Save size={16} />
          Simpan karakter
        </Button>
      </div>
    </Modal>
  );
}
