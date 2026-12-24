import { useState, useRef } from 'react';
import { Upload, FileJson, ShieldCheck, AlertCircle } from 'lucide-react';
import { Modal } from './Modal';
import { Button, ErrorNote, Switch, useAction, Badge } from '../common/ui';
import { importPackage, readPackageFile, type ContentPackage } from '../../import-export/packages';
import { useApp } from '../../app/store';
import { repo } from '../../database/repositories/repository';
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [pack, setPack] = useState<ContentPackage>();
  const [restore, setRestore] = useState(false);
  const [filename, setFilename] = useState('');
  const { run, error, busy } = useAction();
  const select = (file: File) =>
    void run(async () => {
      setPack(await readPackageFile(file));
      setFilename(file.name);
    });
  return (
    <Modal
      title="Bawa sebuah dunia ke sini"
      subtitle="Paket diperiksa terlebih dahulu. Data lama tidak akan ditimpa."
      onClose={onClose}
    >
      <div className="modal-body">
        <input
          hidden
          type="file"
          accept=".json"
          ref={input}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) select(file);
          }}
        />
        <button
          className="file-dropzone"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file) select(file);
          }}
        >
          <FileJson size={34} />
          <strong>{filename || 'Pilih atau jatuhkan paket NeuNova'}</strong>
          <span>.neunova.json · Maksimum 25 MB</span>
        </button>
        {pack && (
          <div className="import-preview">
            <div className="inline-actions">
              <h3>{pack.name}</h3>
              <Badge tone="green">Skema valid</Badge>
            </div>
            <p className="small muted">
              Format {pack.kind} · Skema v{pack.schemaVersion} ·{' '}
              {new Date(pack.exportedAt).toLocaleDateString('id-ID')}
            </p>
            <div className="package-counts">
              {Object.entries(pack.records)
                .filter(([, values]) => values.length)
                .map(([key, values]) => (
                  <div key={key}>
                    <span>{key.replaceAll('_', ' ')}</span>
                    <strong>{values.length}</strong>
                  </div>
                ))}
            </div>
            {pack.kind === 'full' && (
              <Switch
                checked={restore}
                onChange={setRestore}
                label="Pulihkan preferensi global"
                description="Opsional. Menimpa profil, tema, node, dan pengaturanmu. Izin API tetap perlu dikonfirmasi ulang."
              />
            )}
            <p className="info-note">
              <AlertCircle size={16} />
              Semua sesi diimpor sebagai salinan baru. Tinjau lore dan instruksi dari sumber yang tidak
              dikenal sebelum dipakai dengan AI.
            </p>
          </div>
        )}
        <ErrorNote error={error} />
        <p className="small muted icon-text">
          <ShieldCheck size={15} />
          Tidak mengeksekusi skrip atau memulihkan kunci API.
        </p>
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={!pack || busy}
          onClick={() =>
            void run(async () => {
              if (!pack) return;
              const result = await importPackage(pack, restore);
              if (restore) {
                const settings = await repo.get('app_settings', 'settings');
                const profile = await repo.get('profiles', 'me');
                if (settings) useApp.getState().setSettings(settings);
                if (profile) useApp.getState().setProfile(profile.data);
              }
              useApp.getState().toast(`${result.records} rekaman berhasil diimpor.`);
              onClose();
            })
          }
        >
          <Upload size={16} />
          Impor sebagai salinan
        </Button>
      </div>
    </Modal>
  );
}
