import { useState } from 'react';
import { Save, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../components/dialogs/Modal';
import { Button, Field, useAction, ErrorNote } from '../../components/common/ui';
import { schemas, stamp, now, type Story } from '../../types/domain';
import { repo } from '../../database/repositories/repository';
import { useLiveQuery } from '../../hooks/useLiveQuery';
export function StoryEditor({
  story,
  onClose,
  kind = 'story',
}: {
  story?: Story;
  onClose: () => void;
  kind?: 'story' | 'lore';
}) {
  const [value, setValue] = useState(
    () =>
      story ??
      schemas.imported_assets.parse({
        ...stamp(),
        kind,
        builtin: false,
        data: {
          title: '',
          description: '',
          genre: 'Fantasi',
          cover: '/assets/aetherfall.jpg',
          tags: [],
          author: 'Penjelajah',
          version: '1.0',
          opening: '',
          setting: '',
          characters: [],
          lore: [],
          rules: '',
        },
      }),
  );
  const [relationshipPreset, setRelationshipPreset] = useState(
    JSON.stringify(story?.data.relationships ?? [], null, 2),
  );
  const [enginePreset, setEnginePreset] = useState(JSON.stringify(story?.data.enginePreset ?? {}, null, 2));
  const [lore, setLore] = useState(value.data.lore);
  const { data: characters } = useLiveQuery(() => repo.all('characters'), [], []);
  const { run, busy, error } = useAction();
  const update = (key: keyof Story['data'], text: string) =>
    setValue({ ...value, data: { ...value.data, [key]: text } });
  return (
    <Modal
      size="wide"
      title={
        story
          ? 'Sunting paket cerita'
          : kind === 'lore'
            ? 'Rangkai pengetahuan sebuah dunia'
            : 'Ciptakan pintu ke dunia baru'
      }
      onClose={onClose}
    >
      <div className="modal-body form-grid">
        <Field label="Judul paket">
          <input value={value.data.title} maxLength={120} onChange={(e) => update('title', e.target.value)} />
        </Field>
        <Field label="Genre">
          <input value={value.data.genre} maxLength={60} onChange={(e) => update('genre', e.target.value)} />
        </Field>
        <Field label="Deskripsi" className="full-width">
          <textarea
            rows={2}
            value={value.data.description}
            onChange={(e) => update('description', e.target.value)}
          />
        </Field>
        <Field label="Penulis">
          <input
            value={value.data.author}
            maxLength={80}
            onChange={(e) => update('author', e.target.value)}
          />
        </Field>
        <Field label="Versi">
          <input
            value={value.data.version}
            maxLength={30}
            onChange={(e) => update('version', e.target.value)}
          />
        </Field>
        <Field label="Ilustrasi">
          <select value={value.data.cover} onChange={(e) => update('cover', e.target.value)}>
            <option value="/assets/aetherfall.jpg">Aetherfall · Fantasi</option>
            <option value="/assets/neo-kyoto.jpg">Neo Kyoto · Sci-fi</option>
            <option value="/assets/nocturne.jpg">Nocturne · Misteri</option>
          </select>
        </Field>
        <Field label="Tag (pisahkan koma)">
          <input
            value={value.data.tags.join(', ')}
            onChange={(e) =>
              setValue({
                ...value,
                data: { ...value.data, tags: e.target.value.split(',').map((t) => t.trim()) },
              })
            }
          />
        </Field>
        <Field label="Latar dunia" className="full-width">
          <textarea rows={3} value={value.data.setting} onChange={(e) => update('setting', e.target.value)} />
        </Field>
        {kind !== 'lore' && (
          <>
            <Field
              label="Adegan pembuka"
              className="full-width"
              hint="Narasi awal lokal. Jangan tentukan tindakan atau perasaan pemain."
            >
              <textarea
                rows={5}
                value={value.data.opening}
                onChange={(e) => update('opening', e.target.value)}
              />
            </Field>
            <div className="full-width">
              <div className="field-label">Karakter dari koleksimu</div>
              {characters.length ? (
                <div className="check-list">
                  {characters.map((c) => (
                    <label key={c.id}>
                      <input
                        type="checkbox"
                        checked={value.data.characters.some((v) => v.name === c.name)}
                        onChange={(e) =>
                          setValue({
                            ...value,
                            data: {
                              ...value.data,
                              characters: e.target.checked
                                ? [...value.data.characters, c]
                                : value.data.characters.filter((v) => v.name !== c.name),
                            },
                          })
                        }
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="small muted">Buat karakter di tab Karakter untuk menambahkannya ke paket.</p>
              )}
            </div>
          </>
        )}
        <div className="full-width">
          <div className="section-title">
            <h3>Lore awal · {lore.reduce((n, e) => n + e.content.length, 0).toLocaleString()} / 54.000</h3>
            <Button
              variant="secondary"
              onClick={() =>
                setLore([
                  ...lore,
                  {
                    title: 'Bagian baru',
                    category: 'World Setting',
                    content: '',
                    keywords: [],
                    mandatory: false,
                    version: 1,
                  },
                ])
              }
            >
              <Plus size={15} />
              Bagian
            </Button>
          </div>
          {lore.map((section, i) => (
            <div className="settings-block" key={i}>
              <div className="form-grid">
                <Field label={`Judul bagian ${i + 1}`}>
                  <input
                    value={section.title}
                    maxLength={160}
                    onChange={(e) =>
                      setLore(lore.map((v, j) => (j === i ? { ...v, title: e.target.value } : v)))
                    }
                  />
                </Field>
                <Field label={`Kategori bagian ${i + 1}`}>
                  <input
                    value={section.category}
                    maxLength={80}
                    onChange={(e) =>
                      setLore(lore.map((v, j) => (j === i ? { ...v, category: e.target.value } : v)))
                    }
                  />
                </Field>
              </div>
              <Field label={`Isi bagian ${i + 1}`}>
                <textarea
                  rows={4}
                  value={section.content}
                  onChange={(e) =>
                    setLore(lore.map((v, j) => (j === i ? { ...v, content: e.target.value } : v)))
                  }
                />
              </Field>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={section.mandatory}
                  onChange={(e) =>
                    setLore(lore.map((v, j) => (j === i ? { ...v, mandatory: e.target.checked } : v)))
                  }
                />
                Selalu sertakan
              </label>
              <Button variant="ghost" onClick={() => setLore(lore.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
                Hapus bagian dari isian
              </Button>
            </div>
          ))}
        </div>
        <Field label="Aturan naratif" className="full-width">
          <textarea rows={3} value={value.data.rules} onChange={(e) => update('rules', e.target.value)} />
        </Field>
        <details className="full-width settings-block">
          <summary>Preset lanjutan cerita</summary>
          <Field
            label="Preset hubungan JSON"
            hint="Daftar fromName, toName (atau player), trust, affinity, label. Nama harus cocok dengan karakter paket."
          >
            <textarea
              rows={4}
              value={relationshipPreset}
              onChange={(e) => setRelationshipPreset(e.target.value)}
            />
          </Field>
          <Field
            label="Preset mesin JSON"
            hint='Objek konfigurasi sesi, misalnya {"simulationMinutes":5}. {} mengikuti default global. Tidak dapat memuat kunci API.'
          >
            <textarea rows={3} value={enginePreset} onChange={(e) => setEnginePreset(e.target.value)} />
          </Field>
        </details>
        <ErrorNote error={error} />
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              if (!value.data.title.trim()) throw new Error('Judul wajib diisi.');
              if (lore.reduce((n, e) => n + e.content.length, value.data.rules.length) > 54000)
                throw new Error('Lore + aturan melebihi 54.000 karakter.');
              await repo.put('imported_assets', {
                ...value,
                builtin: false,
                updatedAt: now(),
                data: {
                  ...value.data,
                  tags: value.data.tags.filter(Boolean),
                  relationships: JSON.parse(relationshipPreset) as Story['data']['relationships'],
                  enginePreset: JSON.parse(enginePreset) as Story['data']['enginePreset'],
                  lore,
                },
              });
              onClose();
            }, 'Paket disimpan ke koleksi.')
          }
        >
          <Save size={16} />
          Simpan paket
        </Button>
      </div>
    </Modal>
  );
}
