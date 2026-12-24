import { ArrowUpRight, Users, Bookmark } from 'lucide-react';
import type { Story } from '../../types/domain';
import { safeImage } from '../../import-export/packages';
export function StoryCard({
  story,
  onOpen,
  onSave,
  saved = false,
}: {
  story: Story;
  onOpen: (story: Story) => void;
  onSave?: () => void;
  saved?: boolean;
}) {
  return (
    <article className="story-card">
      <button
        className="story-image-button"
        onClick={() => onOpen(story)}
        aria-label={`Jelajahi ${story.data.title}`}
      >
        <img src={safeImage(story.data.cover)} alt={`Dunia ${story.data.title}`} loading="lazy" />
        <span className="story-image-shade" />
        <span className="genre-badge">{story.data.genre}</span>
        <span className="story-open-arrow">
          <ArrowUpRight size={18} />
        </span>
      </button>
      {onSave && (
        <button
          className={`save-story ${saved ? 'saved' : ''}`}
          aria-label={saved ? 'Sudah di koleksi' : 'Simpan ke koleksi'}
          onClick={onSave}
        >
          <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
        </button>
      )}
      <button className="story-info" onClick={() => onOpen(story)}>
        <h3>{story.data.title}</h3>
        <p>{story.data.description}</p>
        <div className="story-meta">
          <span>
            <Users size={13} />
            {story.data.characters.length} karakter
          </span>
          <span className="dot-separator" />
          <span>{story.data.tags[0] ?? story.data.genre}</span>
        </div>
      </button>
    </article>
  );
}
