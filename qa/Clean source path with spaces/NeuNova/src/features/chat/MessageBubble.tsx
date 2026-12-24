import { useState } from 'react';
import { Copy, RotateCcw, Pencil, Trash2, AlertTriangle, Check, Sparkles } from 'lucide-react';
import type { Message, Settings } from '../../types/domain';
import { NovaMark } from '../../components/common/Brand';
import type { Profile } from '../../types/domain';
import { IconButton, Button, useAction, Field } from '../../components/common/ui';
import { Modal, confirmAction } from '../../components/dialogs/Modal';
import { invalidateConversation, regenerate } from '../../ai/orchestrator/chat';
export function RoleplayText({ content }: { content: string }) {
  return (
    <div className="roleplay-text">
      {content.split(/\n\s*\n/).map((paragraph, i) => (
        <p key={i}>
          {paragraph
            .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
            .map((part, n) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={n}>{part.slice(2, -2)}</strong>
              ) : part.startsWith('*') && part.endsWith('*') ? (
                <em key={n}>{part.slice(1, -1)}</em>
              ) : (
                <span key={n}>{part}</span>
              ),
            )}
        </p>
      ))}
    </div>
  );
}
async function copyText(text: string) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      /* clipboard permission unavailable */
    }
  }
  const input = document.createElement('textarea');
  input.value = text;
  document.body.append(input);
  input.select();
  const ok = document.execCommand('copy');
  input.remove();
  if (!ok) throw new Error('Browser tidak mengizinkan penyalinan. Pilih teks lalu salin manual.');
}
export function MessageBubble({
  message,
  last,
  busy,
  settings,
  profile,
}: {
  message: Message;
  last: boolean;
  busy: boolean;
  settings: Settings;
  profile: Profile;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(message.content);
  const [copied, setCopied] = useState(false);
  const { run } = useAction();
  const isUser = message.role === 'user';
  return (
    <article
      className={`chat-message ${isUser ? 'user' : 'assistant'} ${message.status === 'streaming' ? 'is-streaming' : ''}`}
    >
      <div className="message-avatar">
        {isUser ? <span className="avatar small">{profile.name[0]}</span> : <NovaMark size={30} />}
      </div>
      <div className="message-main">
        <div className="message-byline">
          <strong>{isUser ? profile.name : 'NeuNova'}</strong>
          {!isUser && (
            <span className="narrator-label">{message.replyTo ? 'Narator' : 'Pembuka cerita'}</span>
          )}
          {message.mode === 'ooc' && <span className="ooc-label">OOC</span>}
          <time>
            {new Date(message.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
          </time>
          {message.editedAt && <span className="small muted">disunting</span>}
        </div>
        {message.content ? (
          <RoleplayText content={message.content} />
        ) : message.status === 'streaming' ? (
          <div className="thinking-indicator">
            <span />
            <span />
            <span />
            <small>Merangkai dunia…</small>
          </div>
        ) : null}
        {message.status === 'streaming' && message.content && <span className="stream-cursor" />}
        {message.error && (
          <div className={message.status === 'cancelled' ? 'info-note small' : 'error-note'}>
            <AlertTriangle size={16} />
            <span>{message.error}</span>
          </div>
        )}
        {message.reviews.length > 0 && (
          <details className="message-review">
            <summary>
              <Sparkles size={12} />
              {message.replyTo ? 'Catatan tinjauan' : 'Tentang pembuka'}
            </summary>
            {message.reviews.map((r, i) => (
              <p key={i}>{r}</p>
            ))}
          </details>
        )}
        {message.status !== 'streaming' && (
          <div className="message-actions">
            <IconButton
              label="Salin pesan"
              onClick={() =>
                void run(async () => {
                  await copyText(message.content);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })
              }
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </IconButton>
            <IconButton
              label="Sunting pesan"
              disabled={busy}
              onClick={() => {
                setText(message.content);
                setEditing(true);
              }}
            >
              <Pencil size={14} />
            </IconButton>
            {!isUser && message.replyTo && last && (
              <IconButton
                label="Buat ulang respons"
                disabled={busy}
                onClick={() => void run(() => regenerate(message, settings))}
              >
                <RotateCcw size={14} />
              </IconButton>
            )}
            <IconButton
              label="Hapus pesan"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  if (
                    await confirmAction(
                      'Hapus pesan ini?',
                      'Respons pasangan ikut dihapus bila pesan pemain dihapus. Memori terkait dipertahankan tetapi ditandai belum pasti.',
                      true,
                    )
                  )
                    await invalidateConversation(message.sessionId, message.id);
                })
              }
            >
              <Trash2 size={14} />
            </IconButton>
            {last && message.status === 'error' && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => void run(() => regenerate(message, settings))}
              >
                Coba lagi
              </Button>
            )}
          </div>
        )}
      </div>
      {editing && (
        <Modal
          title="Sunting pesan"
          subtitle="Memori yang bersumber dari pesan ini akan ditandai perlu ditinjau."
          onClose={() => setEditing(false)}
        >
          <div className="modal-body">
            <Field label="Isi pesan">
              <textarea rows={10} maxLength={120000} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
          </div>
          <div className="modal-footer">
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Batal
            </Button>
            <Button
              disabled={!text.trim()}
              onClick={() =>
                void run(async () => {
                  await invalidateConversation(message.sessionId, message.id, text);
                  setEditing(false);
                }, 'Pesan diperbarui.')
              }
            >
              Simpan perubahan
            </Button>
          </div>
        </Modal>
      )}
    </article>
  );
}
