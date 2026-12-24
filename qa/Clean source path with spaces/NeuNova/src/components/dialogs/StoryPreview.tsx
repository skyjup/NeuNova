import { ArrowRight, Compass, MapPin, Users } from 'lucide-react';
import { Modal } from './Modal';
import type { Story } from '../../types/domain';
import { safeImage } from '../../import-export/packages';
import { Badge, Button, useAction } from '../common/ui';
import { createSession } from '../../sessions/service';
import { useApp } from '../../app/store';
import { navigate } from '../../app/router';
export function StoryPreview({ story, onClose }: { story: Story; onClose: () => void }) {
  const { run, busy } = useAction();
  const start = () =>
    void run(async () => {
      const session = await createSession(story.data.title, useApp.getState().profile, story);
      navigate(`/chat/${session.id}`);
      onClose();
    });
  return (
    <Modal size="wide" title="Sebuah dunia baru menantimu" onClose={onClose}>
      <div className="story-preview-cover">
        <img src={safeImage(story.data.cover)} alt={story.data.title} />
        <div>
          <Badge>{story.data.genre}</Badge>
          <h2>{story.data.title}</h2>
          <p>{story.data.description}</p>
        </div>
      </div>
      <div className="modal-body story-preview-body">
        <div className="preview-main">
          <div className="eyebrow">
            <MapPin size={13} /> DUNIA CERITA
          </div>
          <p>{story.data.setting}</p>
          <div className="tag-row">
            {story.data.tags.map((tag) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
          </div>
          <h3>Awal sebuah kemungkinan</h3>
          <div className="opening-preview">
            {story.data.opening.replace(/\*/g, '').slice(0, 550)}
            {story.data.opening.length > 550 ? '…' : ''}
          </div>
        </div>
        <div className="preview-characters">
          <div className="eyebrow">
            <Users size={13} /> YANG AKAN KAMU TEMUI
          </div>
          {story.data.characters.map((c) => (
            <div className="character-mini" key={c.name}>
              <span
                className="character-avatar"
                style={{ '--character-color': c.color } as React.CSSProperties}
              >
                {c.name[0]}
              </span>
              <div>
                <strong>{c.name}</strong>
                <small>{c.occupation}</small>
              </div>
            </div>
          ))}
          <small className="muted">
            {story.data.author}
            <br />
            Paket v{story.data.version} · tersimpan lokal
          </small>
        </div>
      </div>
      <div className="modal-footer">
        <span className="muted small">
          <Compass size={14} /> Kamu menentukan jalan ceritanya.
        </span>
        <Button onClick={start} disabled={busy}>
          {busy ? 'Menciptakan dunia…' : 'Mulai cerita'}
          <ArrowRight size={16} />
        </Button>
      </div>
    </Modal>
  );
}
