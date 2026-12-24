import { useState } from 'react';
import { Link2, Unlink, ShieldCheck } from 'lucide-react';
import { repo } from '../database/repositories/repository';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { Button, Badge, EmptyState, ErrorNote, useAction } from '../components/common/ui';
import { Modal, confirmAction } from '../components/dialogs/Modal';
import { linkLore, unlinkLore, loreLinkMembers } from './engine';
import type { LoreEntry } from '../types/domain';
export function LoreLinks({ entry, onClose }: { entry: LoreEntry; onClose: () => void }) {
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const { data: current } = useLiveQuery(
    () => repo.get('lore_entries', entry.id, entry.sessionId),
    [entry.id, entry.sessionId],
    undefined,
  );
  const { data: linked } = useLiveQuery(
    () => loreLinkMembers(entry.id, entry.sessionId),
    [entry.id, entry.sessionId],
    [],
  );
  const [selected, setSelected] = useState<string[]>([]);
  const { run, busy, error } = useAction();
  const joined = new Set([entry.sessionId, ...linked.map((p) => p.entry.sessionId)]);
  const choices = sessions.filter((s) => !joined.has(s.id));
  const chosen = selected.filter((id) => choices.some((s) => s.id === id));
  return (
    <Modal
      title="Tautan lore"
      subtitle="Hubungkan bagian pilihan, bukan seluruh isi percakapan."
      onClose={onClose}
    >
      <div className="modal-body lore-link-dialog">
        <div className="lore-link-heading">
          <Link2 size={21} />
          <div>
            <strong>{current?.title || entry.title}</strong>
            <p className="small muted">{sessions.find((s) => s.id === entry.sessionId)?.title}</p>
          </div>
        </div>
        <div className="info-note">
          <ShieldCheck size={18} />
          <span>
            Memori panjang, memori pendek, dan pesan tidak ikut dibagikan. Tautan berlaku di penyimpanan lokal
            ini, bukan sinkronisasi antarperangkat.
          </span>
        </div>
        {linked.length > 1 && (
          <section>
            <h4>Percakapan tertaut</h4>
            <p className="small muted">
              Penyuntingan bagian ini dari salah satu percakapan akan memperbarui isi, judul, kategori, kata
              kunci, dan opsi wajib di semua percakapan berikut.
            </p>
            <div className="lore-linked-sessions">
              {linked.map((p) => (
                <div key={p.entry.id}>
                  <span>{p.session.title}</span>
                  {p.entry.sessionId === entry.sessionId && <Badge>Sesi ini</Badge>}
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              disabled={busy || !current}
              onClick={() =>
                void run(async () => {
                  if (
                    current &&
                    (await confirmAction(
                      'Putus tautan bagian ini?',
                      'Isi lore di semua percakapan tetap ada. Bagian di percakapan ini menjadi salinan independen; memori tidak berubah.',
                    ))
                  ) {
                    await unlinkLore(current);
                    onClose();
                  }
                }, 'Tautan diputus. Salinan lore lokal tetap tersimpan.')
              }
            >
              <Unlink size={15} />
              Putus tautan sesi ini
            </Button>
          </section>
        )}
        <section>
          <h4>Pilih percakapan tujuan</h4>
          <p className="small muted">
            Bagian baru akan ditambahkan ke percakapan pilihan, tanpa menimpa lore lokal yang sudah ada.
            Setelah tertaut, perubahan akan tersinkron dua arah.
          </p>
          <div className="lore-link-choices">
            {choices.map((s) => (
              <label className="checkbox-label lore-link-choice" key={s.id}>
                <input
                  type="checkbox"
                  checked={chosen.includes(s.id)}
                  aria-label={`Tautkan ke ${s.title}`}
                  onChange={(e) =>
                    setSelected((ids) =>
                      e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id),
                    )
                  }
                />
                <span>
                  {s.title}
                  {s.status === 'archived' && <small> · arsip</small>}
                </span>
              </label>
            ))}
          </div>
          {!choices.length && (
            <EmptyState
              compact
              title="Belum ada tujuan tambahan"
              description="Buat percakapan lain terlebih dahulu, atau semua percakapan sudah terhubung dengan bagian ini."
            />
          )}
        </section>
        <ErrorNote error={error} />
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={onClose}>
          Tutup
        </Button>
        <Button
          disabled={busy || !chosen.length || !current}
          onClick={() =>
            void run(async () => {
              if (!current) return;
              await linkLore(current, chosen);
              onClose();
            }, 'Lore pilihan ditautkan. Memori tetap terpisah.')
          }
        >
          <Link2 size={16} />
          Tautkan ke {chosen.length} percakapan
        </Button>
      </div>
    </Modal>
  );
}
