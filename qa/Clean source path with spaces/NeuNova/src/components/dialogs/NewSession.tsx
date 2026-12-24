import { useState } from 'react';
import { Plus, ArrowRight, Feather } from 'lucide-react';
import { Modal } from './Modal';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import { useApp } from '../../app/store';
import { createSession } from '../../sessions/service';
import { navigate } from '../../app/router';
import { safeImage } from '../../import-export/packages';
import { Button, Field, ErrorNote, useAction } from '../common/ui';
export function NewSession() {
  const [title, setTitle] = useState('');
  const [template, setTemplate] = useState('');
  const { data: stories } = useLiveQuery(() => repo.all('imported_assets'), [], []);
  const { run, busy, error } = useAction();
  const close = () => useApp.setState({ newSession: false });
  return (
    <Modal
      title="Setiap dunia dimulai dengan satu ide."
      subtitle="Pilih titik awal, lalu jadikan ceritanya milikmu."
      onClose={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const session = await createSession(
              title,
              useApp.getState().profile,
              stories.find((s) => s.id === template),
            );
            close();
            navigate(`/chat/${session.id}`);
          });
        }}
      >
        <div className="modal-body">
          <Field label="Nama ceritamu">
            <input
              autoFocus
              placeholder="Petualangan yang belum ditulis…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
            />
          </Field>
          <div className="field-label form-section-label">Titik awal</div>
          <div className="template-options">
            <button
              type="button"
              className={`template-choice blank ${template === '' ? 'selected' : ''}`}
              onClick={() => setTemplate('')}
            >
              <span>
                <Feather size={24} />
              </span>
              <div>
                <strong>Kanvas kosong</strong>
                <small>Bangun dunia dari imajinasimu</small>
              </div>
              <Plus size={18} />
            </button>
            {stories.map((story) => (
              <button
                type="button"
                key={story.id}
                className={`template-choice ${template === story.id ? 'selected' : ''}`}
                onClick={() => {
                  setTemplate(story.id);
                  if (!title) setTitle(story.data.title);
                }}
              >
                <img src={safeImage(story.data.cover)} alt="" />
                <div>
                  <strong>{story.data.title}</strong>
                  <small>
                    {story.data.genre} · {story.data.characters.length} karakter
                  </small>
                </div>
                <span className="radio-circle" />
              </button>
            ))}
          </div>
          <p className="small muted">
            Sesi baru memiliki lore, karakter, memori, dan identitas pemain yang terpisah. Tidak ada data yang
            bercampur.
          </p>
          <ErrorNote error={error} />
        </div>
        <div className="modal-footer">
          <Button type="button" variant="ghost" onClick={close}>
            Nanti saja
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Menyiapkan…' : 'Ciptakan cerita'}
            <ArrowRight size={16} />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
