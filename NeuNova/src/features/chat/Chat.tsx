import { journalDraft, readDraftJournal } from '../../sessions/draft-journal';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Square,
  SlidersHorizontal,
  BookOpen,
  Brain,
  Globe2,
  Users,
  ChevronRight,
  Plus,
  KeyRound,
  Eye,
  MessageSquare,
  PanelRightClose,
  Sparkles,
  Paperclip,
  MapPin,
  Clock3,
} from 'lucide-react';
import { useRoute, navigate } from '../../app/router';
import { repo } from '../../database/repositories/repository';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { useApp } from '../../app/store';
import { Button, Badge, EmptyState, IconButton, Spinner, useAction } from '../../components/common/ui';
import { sendMessage, cancelGeneration } from '../../ai/orchestrator/chat';
import { saveDraft } from '../../sessions/service';
import { VirtualMessages } from './VirtualMessages';
import { Inspector } from './Inspector';
import { Modal } from '../../components/dialogs/Modal';
import { buildContext, type BuiltContext } from '../../ai/context/builder';
import { hasTaskKey } from '../../ai/orchestrator/stages';
import { safeImage } from '../../import-export/packages';
import { catchUpWorld, advanceWorld } from '../../world/engine';
export default function Chat() {
  const { parts } = useRoute();
  const sessionId = parts[1] ?? '';
  const { settings, generating } = useApp();
  const { data: session, loading } = useLiveQuery(
    () => repo.get('sessions', sessionId),
    [sessionId],
    undefined,
  );
  const { data: messages } = useLiveQuery(() => repo.forSession('messages', sessionId), [sessionId], []);
  const { data: characters } = useLiveQuery(() => repo.forSession('characters', sessionId), [sessionId], []);
  const { data: world } = useLiveQuery(() => repo.forSession('world_states', sessionId), [sessionId], []);
  const { data: memories } = useLiveQuery(() => repo.forSession('long_memories', sessionId), [sessionId], []);
  const { data: lore } = useLiveQuery(() => repo.forSession('lore_entries', sessionId), [sessionId], []);
  const { data: identities } = useLiveQuery(
    () => repo.forSession('session_profiles', sessionId),
    [sessionId],
    [],
  );
  const globalProfile = useApp((s) => s.profile);
  const player = identities[0]?.useGlobal ? globalProfile : (identities[0]?.data ?? globalProfile);
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<'rp' | 'ooc'>('rp');
  const [inspector, setInspector] = useState<string>();
  const [context, setContext] = useState<BuiltContext>();
  const [rail, setRail] = useState(true);
  const [keyReady, setKeyReady] = useState(false);
  const { run } = useAction();
  const loadedId = useRef('');
  const draftRef = useRef('');
  const editor = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const scrollIntent = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const busy = !!generating[sessionId];
  const ordered = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  useEffect(() => {
    if (session && loadedId.current !== session.id) {
      loadedId.current = session.id;
      const recovered = readDraftJournal(session.id, session.updatedAt) ?? session.draft;
      draftRef.current = recovered;
      setDraft(recovered);
      stickToBottom.current = true;
    }
  }, [session]);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void hasTaskKey('gemini', sessionId)
        .then((k) => {
          if (alive) setKeyReady(!!k);
        })
        .catch(() => {
          if (alive) setKeyReady(false);
        });
    };
    refresh();
    window.addEventListener('neunova:vault-change', refresh);
    const unsubscribe = repo.subscribe(refresh);
    return () => {
      alive = false;
      unsubscribe();
      window.removeEventListener('neunova:vault-change', refresh);
    };
  }, [sessionId, inspector, settings.consent]);
  useEffect(() => {
    const id = sessionId;
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (loadedId.current === id)
        void saveDraft(id, draftRef.current).catch((e) => useApp.getState().toast(String(e), 'error'));
    };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || !session) return;
    const engine = { ...settings.engine, ...session.engineOverrides };
    void catchUpWorld(sessionId, engine).catch((e) => useApp.getState().toast(String(e), 'error'));
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible')
        void advanceWorld(sessionId, 1, engine).catch((e) => useApp.getState().toast(String(e), 'error'));
    }, 60000);
    return () => clearInterval(tick);
  }, [sessionId, !!session, settings.engine, session?.engineOverrides]);
  useEffect(() => {
    const flush = () => {
      if (loadedId.current === sessionId) {
        journalDraft(sessionId, draftRef.current);
        void saveDraft(sessionId, draftRef.current).catch(() => undefined);
      }
    };
    const hidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('neunova:pause', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('neunova:pause', flush);
    };
  }, [sessionId]);
  const changeDraft = (value: string) => {
    journalDraft(sessionId, value);
    setDraft(value);
    draftRef.current = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () =>
        void saveDraft(sessionId, draftRef.current).catch((e) => useApp.getState().toast(String(e), 'error')),
      350,
    );
  };
  const sending = useRef(false);
  const send = (text = draft) => {
    if (sending.current || busy || !text.trim()) return;
    sending.current = true;
    void run(async () => {
      if (!keyReady || !settings.consent) {
        await saveDraft(sessionId, draftRef.current);
        navigate('/settings?tab=providers');
        useApp
          .getState()
          .toast('Hubungkan provider dan berikan izin konteks. Drafmu tetap tersimpan.', 'info');
        return;
      }
      if (timer.current) clearTimeout(timer.current);
      stickToBottom.current = true;
      const previous = draftRef.current;
      draftRef.current = '';
      journalDraft(sessionId, '');
      setDraft('');
      try {
        await sendMessage(sessionId, text, settings, mode);
      } catch (error) {
        const stored = await repo.forSession('messages', sessionId);
        if (!stored.some((m) => m.role === 'user' && m.content === text.trim())) changeDraft(previous);
        throw error;
      }
      editor.current?.focus();
    }).finally(() => {
      sending.current = false;
    });
  };
  if (loading && !session) return <Spinner text="Membuka duniamu…" />;
  if (!session)
    return (
      <div className="page">
        <EmptyState
          title="Cerita ini tidak ditemukan"
          description="Sesi mungkin telah dihapus atau belum diimpor di perangkat ini."
          action={<Button onClick={() => navigate('/sessions')}>Kembali ke sesi</Button>}
        />
      </div>
    );
  return (
    <div className={`chat-page ${rail ? 'with-rail' : ''}`}>
      <div className="chat-top">
        <IconButton label="Kembali ke sesi" onClick={() => navigate('/sessions')}>
          <ArrowLeft size={19} />
        </IconButton>
        <div className="chat-title">
          <h1>{session.title}</h1>
          <span>
            <span className="status-dot" />
            Tersimpan lokal<span>·</span>
            {session.genre}
          </span>
        </div>
        <div className="chat-top-actions">
          <Button variant="ghost" onClick={() => setInspector('lore')}>
            <BookOpen size={16} />
            <span>Lore dunia</span>
          </Button>
          <Button variant="ghost" onClick={() => setInspector('memory')}>
            <Brain size={16} />
            <span>Memori</span>
          </Button>
          <IconButton label="Pengaturan sesi" onClick={() => setInspector('tools')}>
            <SlidersHorizontal size={18} />
          </IconButton>
          <IconButton label={rail ? 'Tutup panel dunia' : 'Buka panel dunia'} onClick={() => setRail(!rail)}>
            <PanelRightClose size={18} />
          </IconButton>
        </div>
      </div>
      <div className="chat-body">
        <div className="conversation">
          <div
            className="message-scroll"
            ref={scroll}
            onWheel={(e) => {
              scrollIntent.current = Date.now();
              if (e.deltaY < 0) stickToBottom.current = false;
            }}
            onPointerDown={() => {
              scrollIntent.current = Date.now();
            }}
            onTouchMove={() => {
              scrollIntent.current = Date.now();
              stickToBottom.current = false;
            }}
            onKeyDown={(e) => {
              if (['Home', 'PageUp', 'ArrowUp'].includes(e.key)) {
                scrollIntent.current = Date.now();
                stickToBottom.current = false;
              }
            }}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (Date.now() - scrollIntent.current < 800)
                stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
            }}
          >
            <div className="conversation-start">
              <span className="conversation-day">AWAL DARI SEBUAH CERITA</span>
              <div className="conversation-world">
                <img src={safeImage(session.cover)} alt="" />
                <div>
                  <Badge>{session.genre}</Badge>
                  <h2>{session.title}</h2>
                  <p>{session.description || 'Sebuah dunia yang menunggu untuk kamu bentuk.'}</p>
                </div>
              </div>
              <span className="story-start-note">
                <Sparkles size={13} />
                Kamu adalah penulis dari setiap keputusanmu.
              </span>
            </div>
            <div className="messages-inner">
              <VirtualMessages
                messages={ordered}
                scroller={scroll}
                pinned={stickToBottom}
                settings={settings}
                busy={busy}
                profile={player}
              />
              {!ordered.length && (
                <div className="blank-conversation">
                  <Sparkles size={30} />
                  <h3>Kalimat pertama adalah milikmu.</h3>
                  <p>Tetapkan suasana, perkenalkan karaktermu, atau biarkan narator membuka adegan.</p>
                  <div className="suggested-prompts">
                    <button
                      onClick={() =>
                        changeDraft(
                          'OOC: Buka adegan di sebuah tempat yang misterius. Perkenalkan NPC tanpa menentukan tindakan atau perasaan karaktermu.',
                        )
                      }
                    >
                      Mulai dengan sebuah misteri
                      <ChevronRight size={15} />
                    </button>
                    <button onClick={() => setInspector('characters')}>
                      Bentuk karakter terlebih dahulu
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="composer-area">
            {(!keyReady || !settings.consent) && (
              <div className="connect-banner">
                <KeyRound size={15} />
                <span>Hubungkan Gemini untuk menghidupkan percakapan.</span>
                <button onClick={() => navigate('/settings?tab=providers')}>
                  Atur provider
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
            <div className={`composer ${mode === 'ooc' ? 'ooc' : ''}`}>
              <textarea
                ref={editor}
                aria-label="Pesan roleplay"
                value={draft}
                onChange={(e) => changeDraft(e.target.value)}
                maxLength={20000}
                rows={2}
                placeholder={
                  mode === 'ooc' ? 'Arahan di luar karakter…' : 'Apa yang kamu katakan atau lakukan?'
                }
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    window.innerWidth > 640
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="composer-bottom">
                <div className="composer-tools">
                  <IconButton label="Tambahkan konteks lore" onClick={() => setInspector('lore')}>
                    <Paperclip size={17} />
                  </IconButton>
                  <button
                    className={`composer-mode ${mode === 'ooc' ? 'active' : ''}`}
                    onClick={() => setMode(mode === 'rp' ? 'ooc' : 'rp')}
                    title="Ganti antara roleplay dan arahan di luar karakter"
                  >
                    <MessageSquare size={14} />
                    {mode === 'rp' ? 'Roleplay' : 'OOC'}
                  </button>
                  <button
                    className="context-preview-button"
                    onClick={() =>
                      void run(async () =>
                        setContext(
                          await buildContext(session, draft || '-', {
                            ...settings.engine,
                            ...session.engineOverrides,
                          }),
                        ),
                      )
                    }
                  >
                    <Eye size={14} />
                    <span>Konteks</span>
                  </button>
                </div>
                <div className="composer-submit">
                  <span className="composer-model">
                    <span className="gemini-star">✦</span>Gemini
                  </span>
                  {busy ? (
                    <button
                      className="send-button stop"
                      aria-label="Hentikan generasi"
                      onClick={() => cancelGeneration(sessionId)}
                    >
                      <Square size={16} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      className="send-button"
                      aria-label="Kirim pesan"
                      disabled={!draft.trim()}
                      onClick={() => send()}
                    >
                      <ArrowUp size={21} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="composer-hint">
              <span>Kamu mengendalikan karaktermu. Selalu.</span>
              {ordered.some((m) => m.role === 'user') && (
                <button disabled={busy || !!draft.trim()} onClick={() => send('-')}>
                  Lanjutkan adegan <ChevronRight size={11} />
                </button>
              )}
              <span>Enter untuk kirim · Shift + Enter baris baru</span>
            </div>
          </div>
        </div>
        {rail && (
          <aside className="scene-rail">
            <div className="scene-rail-heading">
              <span className="eyebrow">DI BALIK CERITA</span>
              <Badge>Live state</Badge>
            </div>
            <div className="scene-art">
              <img src={safeImage(session.cover)} alt="" />
              <div>
                <Globe2 size={17} />
                <span>{session.genre}</span>
              </div>
            </div>
            <section>
              <h3>Di mana kita berada</h3>
              <div className="scene-detail">
                <MapPin size={15} />
                <span>{world[0]?.location ?? 'Belum ditentukan'}</span>
              </div>
              <div className="scene-detail">
                <Clock3 size={15} />
                <span>
                  Hari {world[0]?.day ?? 1} ·{' '}
                  {String(Math.floor(((world[0]?.minute ?? 0) % 1440) / 60)).padStart(2, '0')}:
                  {String((world[0]?.minute ?? 0) % 60).padStart(2, '0')}
                </span>
              </div>
              <button className="rail-text-link" onClick={() => setInspector('world')}>
                Lihat dunia
                <ChevronRight size={13} />
              </button>
            </section>
            <section>
              <div className="rail-section-title">
                <h3>Karakter</h3>
                <span>{characters.length}</span>
              </div>
              {characters.slice(0, 4).map((c) => (
                <button key={c.id} className="rail-character" onClick={() => setInspector('characters')}>
                  <span
                    className="character-avatar small"
                    style={{ '--character-color': c.color } as React.CSSProperties}
                  >
                    {c.name[0]}
                  </span>
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.occupation || 'Karakter cerita'}</small>
                  </span>
                </button>
              ))}
              <button className="rail-add" onClick={() => setInspector('characters')}>
                <Plus size={13} />
                Kelola karakter
              </button>
            </section>
            <section>
              <div className="rail-section-title">
                <h3>Ingatan cerita</h3>
                <Brain size={15} />
              </div>
              <p className="small muted">
                {memories.filter((m) => m.status !== 'archived').length
                  ? memories.filter((m) => m.status !== 'archived')[0]?.content
                  : 'Momen penting akan diingat seiring ceritamu berjalan.'}
              </p>
              <div className="rail-memory-count">
                <span>{memories.filter((m) => m.status !== 'archived').length} / 20 memori panjang</span>
                <span>{lore.length} bagian lore</span>
              </div>
              <button className="rail-text-link" onClick={() => setInspector('memory')}>
                Buka memori
                <ChevronRight size={13} />
              </button>
            </section>
            <div className="agency-note">
              <Users size={18} />
              <p>
                <strong>
                  Ceritanya beradaptasi.
                  <br />
                  Kendalinya tetap milikmu.
                </strong>
                <br />
                Narator tidak menentukan tindakan atau pikiran pemain.
              </p>
            </div>
          </aside>
        )}
      </div>
      {inspector && (
        <Inspector
          key={session.id}
          session={session}
          initialTab={inspector}
          onClose={() => setInspector(undefined)}
        />
      )}{' '}
      {context && (
        <Modal
          size="wide"
          title="Yang akan dibaca narator"
          subtitle={`Perkiraan ${context.estimatedTokens.toLocaleString()} token input · bukan hitungan tokenizer provider`}
          onClose={() => setContext(undefined)}
        >
          <div className="modal-body context-inspector">
            <p className="info-note">
              Ini konteks terpilih sebelum permintaan. Lore dan memori yang tidak relevan tidak disertakan.
              Semua data di bawah tetap lokal sampai kamu mengirim pesan.
            </p>
            {context.blocks.map((b, i) => (
              <details key={i}>
                <summary>
                  {b.name}
                  {b.mandatory && <Badge>Wajib</Badge>}
                </summary>
                <pre>{b.text}</pre>
                {b.references.length > 0 && <small>Sumber: {b.references.join(', ')}</small>}
              </details>
            ))}
            <details>
              <summary>Percakapan terpilih · {context.messages.length} pesan</summary>
              {context.messages.map((m, i) => (
                <pre key={i}>
                  {m.role}: {m.content}
                </pre>
              ))}
            </details>
            {context.omitted.length > 0 && (
              <p className="small muted">Di luar anggaran: {context.omitted.join(', ')}</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
