import { saveCharacter, removeCharacter } from '../../characters/service';
import { confirmAction } from '../../components/dialogs/Modal';
import { AdvancedSettings } from '../settings/AdvancedSettings';
import { useState } from 'react';
import {
  BookOpen,
  Brain,
  Users,
  Globe2,
  UserRound,
  KeyRound,
  SlidersHorizontal,
  Plus,
  Copy,
} from 'lucide-react';
import { Modal } from '../../components/dialogs/Modal';
import type { Session, Character } from '../../types/domain';
import { repo } from '../../database/repositories/repository';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { Button, EmptyState, Badge, useAction } from '../../components/common/ui';
import { LoreEditor } from '../../lore/LoreEditor';
import { MemoryPanel } from '../memory/MemoryPanel';
import { ProfileEditor } from '../settings/ProfileEditor';
import { ProviderSettings } from '../settings/ProviderSettings';
import { CharacterEditor } from '../../characters/CharacterEditor';
import { WorldPanel } from '../../world/WorldPanel';
import { StoryTools } from './StoryTools';
import { stamp } from '../../types/domain';
export function Inspector({
  session,
  initialTab = 'lore',
  onClose,
}: {
  session: Session;
  initialTab?: string;
  onClose: () => void;
}) {
  const [tab, setTab] = useState(initialTab);
  const [editor, setEditor] = useState<Character | 'new'>();
  const { data: characters } = useLiveQuery(
    () => repo.forSession('characters', session.id),
    [session.id],
    [],
  );
  const [libraryOpen, setLibraryOpen] = useState(false);
  const { data: library } = useLiveQuery(() => repo.all('characters'), [], []);
  const { data: profiles } = useLiveQuery(
    () => repo.forSession('session_profiles', session.id),
    [session.id],
    [],
  );
  const { run } = useAction();
  return (
    <Modal
      size="wide"
      title={session.title}
      subtitle="Memori dan data cerita khusus sesi ini. Hanya lore yang kamu tautkan manual yang tersinkron."
      onClose={onClose}
    >
      <div className="inspector-tabs tabs">
        {[
          { id: 'lore', label: 'Lore', icon: BookOpen },
          { id: 'memory', label: 'Memori', icon: Brain },
          { id: 'characters', label: 'Karakter', icon: Users },
          { id: 'world', label: 'Dunia', icon: Globe2 },
          { id: 'tools', label: 'Penceritaan', icon: SlidersHorizontal },
          { id: 'profile', label: 'Identitas', icon: UserRound },
          { id: 'ai', label: 'AI sesi', icon: KeyRound },
        ].map((t) => (
          <button key={t.id} className={tab === t.id ? 'selected' : ''} onClick={() => setTab(t.id)}>
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>
      <div className="inspector-body">
        {tab === 'lore' && <LoreEditor sessionId={session.id} />}{' '}
        {tab === 'memory' && <MemoryPanel sessionId={session.id} />}{' '}
        {tab === 'world' && <WorldPanel sessionId={session.id} />}{' '}
        {tab === 'tools' && <StoryTools session={session} />}{' '}
        {tab === 'profile' && profiles.length > 0 && (
          <ProfileEditor
            key={profiles[0].id}
            session={session}
            initial={profiles[0].data}
            initialUseGlobal={profiles[0].useGlobal}
          />
        )}{' '}
        {tab === 'ai' && (
          <>
            <ProviderSettings session={session} />
            <AdvancedSettings session={session} />
          </>
        )}{' '}
        {tab === 'characters' && (
          <>
            <div className="section-title">
              <div>
                <h3>Karakter dalam cerita ini</h3>
                <p>Pengetahuan, kepribadian, dan relasi yang terpisah dari sesi lain.</p>
              </div>
              <div className="inline-actions">
                <Button variant="secondary" onClick={() => setLibraryOpen(true)}>
                  Dari koleksi
                </Button>
                <Button onClick={() => setEditor('new')}>
                  <Plus size={16} />
                  Karakter
                </Button>
              </div>
            </div>
            {characters.map((c) => (
              <article className="inspector-character" key={c.id}>
                <div className="character-mini">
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
                  <Button variant="ghost" onClick={() => setEditor(c)}>
                    Sunting
                  </Button>
                </div>
                <p>{c.personality}</p>
                <div className="tag-row">
                  {c.tags.map((t) => (
                    <Badge key={t}>{t}</Badge>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void run(async () => {
                      const { sessionId: _scope, ...base } = c;
                      void _scope;
                      await repo.put('characters', { ...base, ...stamp() });
                    }, 'Karakter disalin ke koleksi pribadi.')
                  }
                >
                  <Copy size={14} />
                  Simpan ke koleksi
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void run(async () => {
                      if (
                        await confirmAction(
                          'Hapus karakter sesi?',
                          'Jadwal, keadaan NPC, dan relasinya ikut dihapus. Pesan serta memori historis tetap ada.',
                          true,
                        )
                      )
                        await removeCharacter(c);
                    })
                  }
                >
                  Hapus dari sesi
                </Button>
              </article>
            ))}
            {!characters.length && (
              <EmptyState
                compact
                title="Siapa yang menghuni dunia ini?"
                description="Tambahkan karakter untuk memberi narator kepribadian dan batas pengetahuan yang jelas."
              />
            )}
          </>
        )}
      </div>
      {libraryOpen && (
        <Modal title="Salin karakter dari koleksi" onClose={() => setLibraryOpen(false)}>
          <div className="modal-body">
            {library.map((c) => (
              <Button
                key={c.id}
                variant="secondary"
                onClick={() =>
                  void run(async () => {
                    await saveCharacter({ ...c, ...stamp(), sessionId: session.id });
                    setLibraryOpen(false);
                  }, 'Karakter disalin; koleksi tidak diubah.')
                }
              >
                {c.name}
              </Button>
            ))}
            {!library.length && (
              <p className="muted">
                Koleksi karakter masih kosong. Buat karakter di Koleksi terlebih dahulu.
              </p>
            )}
          </div>
        </Modal>
      )}
      {editor && (
        <CharacterEditor
          sessionId={session.id}
          character={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(undefined)}
        />
      )}
    </Modal>
  );
}
