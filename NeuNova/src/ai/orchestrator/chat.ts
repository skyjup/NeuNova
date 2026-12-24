import { repo, putOp } from '../../database/repositories/repository';
import type { Operation } from '../../database/driver';
import { now, stamp, schemas, type Message, type Settings } from '../../types/domain';
import { hasTaskKey } from './stages';
import { useApp } from '../../app/store';
import { buildContext } from '../context/builder';
import { executeTask } from './executor';
import { reviewResponse } from '../features/narrative';
import { scheduleMaintenance } from './queue';
import { redact } from '../../core/security/redact';
import { advanceWorld } from '../../world/engine';
const controllers = new Map<string, AbortController>();
export function cancelGeneration(sessionId: string) {
  controllers.get(sessionId)?.abort(new DOMException('Generasi dibatalkan oleh pengguna.', 'AbortError'));
}
export async function sendMessage(
  sessionId: string,
  content: string,
  settings: Settings,
  mode: 'rp' | 'ooc' = 'rp',
  existingUser?: Message,
  replacing?: Message,
) {
  if (!content.trim()) return;
  if (controllers.has(sessionId)) throw new Error('Tunggu atau hentikan generasi yang sedang berjalan.');
  const controller = new AbortController();
  controllers.set(sessionId, controller);
  useApp.getState().generation(sessionId, true);
  try {
    if (typeof navigator !== 'undefined' && navigator.locks)
      await navigator.locks.request(
        `neunova:generation:${sessionId}`,
        { ifAvailable: true },
        async (lock) => {
          if (!lock) throw new Error('Sesi sedang menghasilkan respons di tab lain.');
          await generateInSession();
        },
      );
    else await generateInSession();
  } finally {
    controllers.delete(sessionId);
    useApp.getState().generation(sessionId, false);
  }
  async function generateInSession() {
    const session = await repo.get('sessions', sessionId);
    if (!session) throw new Error('Sesi tidak ditemukan.');
    if (!settings.consent)
      throw new Error('Aktifkan izin pengiriman konteks di Pengaturan → Provider AI. Drafmu tetap disimpan.');
    if (!(await hasTaskKey('gemini', sessionId)))
      throw new Error('Hubungkan Gemini di Pengaturan → Provider AI. Drafmu tetap tersimpan.');
    controller.signal.throwIfAborted();
    if (existingUser && (existingUser.sessionId !== sessionId || existingUser.role !== 'user'))
      throw new Error('Pesan sumber di luar percakapan.');
    if (replacing) {
      const stored = await repo.get('messages', replacing.id, sessionId);
      const transcript = await repo.forSession('messages', sessionId);
      if (
        !stored ||
        stored.role !== 'assistant' ||
        stored.replyTo !== existingUser?.id ||
        stored.updatedAt !== replacing.updatedAt ||
        stored.content !== replacing.content ||
        transcript.some((m) => m.createdAt > stored.createdAt)
      )
        throw new Error('Respons berubah. Muat ulang sebelum membuat ulang respons terakhir.');
    }
    const user =
      existingUser ??
      schemas.messages.parse({
        ...stamp(),
        sessionId,
        role: 'user',
        content: content.trim(),
        mode,
        status: 'complete',
      });
    const assistant = schemas.messages.parse({
      ...stamp(),
      sessionId,
      role: 'assistant',
      content: '',
      mode,
      status: 'streaming',
      replyTo: user.id,
      ...(replacing ? { replacesId: replacing.id } : {}),
    });
    let text = '';
    let flushChain = Promise.resolve();
    let lastFlush = 0;
    const flush = () => {
      const captured = text;
      flushChain = flushChain.then(async () => {
        if (await repo.get('sessions', sessionId))
          await repo.put('messages', { ...assistant, content: captured, updatedAt: now() });
      });
    };
    const engine = { ...settings.engine, ...session.engineOverrides };
    try {
      const context = await buildContext(
        session,
        mode === 'ooc' ? `[OOC] ${content}` : content,
        engine,
        existingUser?.id,
        repo,
        replacing ? [replacing.id] : [],
      );
      await repo.locked(`session:${sessionId}`, async () => {
        const current = await repo.get('sessions', sessionId);
        if (!current) throw new Error('Sesi tidak ditemukan.');
        if (current.continuityEpoch !== session.continuityEpoch)
          throw new Error('Percakapan berubah; coba lagi.');
        controller.signal.throwIfAborted();
        await repo.transaction([
          ...(existingUser ? [] : [putOp('messages', user)]),
          putOp('messages', assistant),
          putOp('sessions', {
            ...current,
            draft:
              current.draft === session.draft || current.draft.trim() === content.trim() ? '' : current.draft,
            lastActivity: now(),
            updatedAt: now(),
          }),
        ]);
      });
      const result = await executeTask({
        session,
        settings,
        provider: 'gemini',
        task: 'narration',
        system: context.system,
        messages: context.messages,
        signal: controller.signal,
        onChunk: (chunk) => {
          text += chunk;
          if (performance.now() - lastFlush > 250) {
            lastFlush = performance.now();
            flush();
          }
        },
      });
      await flushChain;
      controller.signal.throwIfAborted();
      const history = await repo.forSession('messages', sessionId);
      const memories = await repo.forSession('long_memories', sessionId);
      const reviews = engine.features.selfReview
        ? reviewResponse(
            result.text,
            memories.filter((m) => m.status !== 'archived').map((m) => m.content),
            history.filter((m) => m.id !== assistant.id),
          )
        : [];
      if (result.finishReason && /length|max_tokens|max_token/i.test(result.finishReason))
        reviews.push('Respons mencapai batas output. Kamu dapat melanjutkan adegan.');
      await repo.locked(`session:${sessionId}`, async () => {
        const latest = await repo.get('sessions', sessionId);
        if (!latest) throw new Error('Sesi dihapus saat generasi berjalan.');
        if (latest.continuityEpoch !== session.continuityEpoch)
          throw new Error('Percakapan berubah; respons tidak diterapkan.');
        controller.signal.throwIfAborted();
        const original = replacing ? await repo.get('messages', replacing.id, sessionId) : undefined;
        if (
          replacing &&
          (!original || original.updatedAt !== replacing.updatedAt || original.content !== replacing.content)
        )
          throw new Error('Respons lama berubah. Pengganti tidak diterapkan.');
        await repo.locked(`memory:${sessionId}`, async () => {
          const memoryOps = replacing
            ? await invalidatedMemoryOperations(sessionId, new Set([replacing.id]))
            : [];
          controller.signal.throwIfAborted();
          await repo.transaction([
            ...(replacing ? [{ type: 'delete' as const, table: 'messages' as const, id: replacing.id }] : []),
            ...memoryOps,
            putOp('messages', {
              ...assistant,
              content: result.text,
              provider: result.provider,
              model: result.model,
              status: 'complete',
              replacesId: undefined,
              reviews,
              updatedAt: now(),
            }),
            putOp('sessions', {
              ...latest,
              completedRounds: latest.completedRounds + 1 - (original?.status === 'complete' ? 1 : 0),
              continuityEpoch: latest.continuityEpoch + (replacing ? 1 : 0),
              lastActivity: now(),
              updatedAt: now(),
            }),
          ]);
        });
      });
    } catch (error) {
      await flushChain.catch(() => undefined);
      if (await repo.get('sessions', sessionId)) {
        const stored = await repo.get('messages', assistant.id, sessionId);
        if (stored && replacing) {
          // Failed/cancelled replacement is provisional only: never remove or downgrade the original.
          await repo.remove('messages', assistant.id, sessionId);
        } else if (stored)
          await repo.put('messages', {
            ...stored,
            content: text,
            status: controller.signal.aborted ? 'cancelled' : 'error',
            error: redact(error),
            updatedAt: now(),
          });
      }
      if (replacing)
        useApp
          .getState()
          .toast('Regenerasi tidak diterapkan. Jawaban lama dan memorinya tetap tersimpan.', 'info');
      if (!controller.signal.aborted) throw error;
      return;
    }
    // Noncritical maintenance may fail, but must never rewrite a completed narrative as an error.
    try {
      await advanceWorld(sessionId, engine.simulationMinutes, engine);
      const latest = await repo.get('sessions', sessionId);
      if (latest) await scheduleMaintenance(latest, settings);
    } catch (error) {
      useApp.getState().toast(`Narasi tersimpan; pemeliharaan tertunda: ${redact(error)}`, 'info');
    }
  }
}
async function invalidatedMemoryOperations(sessionId: string, removed: Set<string>): Promise<Operation[]> {
  const memoryOps: Operation[] = [];
  // Derived memories are retained but explicitly marked uncertain, never silently deleted.
  for (const table of ['long_memories', 'short_memories'] as const)
    for (const memory of await repo.forSession(table, sessionId))
      if (memory.status !== 'archived' && memory.sourceMessageIds.some((id) => removed.has(id))) {
        const after = {
          ...memory,
          status: 'uncertain' as const,
          confidence: Math.min(memory.confidence, 0.4),
          version: memory.version + 1,
          updatedAt: now(),
        };
        const version = {
          ...stamp(),
          sessionId,
          memoryId: memory.id,
          layer: memory.layer,
          before: memory,
          after,
          reason: 'Pesan sumber disunting atau dihapus.',
          provider: 'manual' as const,
          changeType: 'update' as const,
        };
        memoryOps.push(
          putOp(table, after),
          putOp('memory_versions', version),
          putOp('memory_logs', {
            ...stamp(),
            sessionId,
            memoryId: memory.id,
            versionId: version.id,
            changeType: 'update',
            reason: version.reason,
          }),
        );
      }
  return memoryOps;
}
export async function invalidateConversation(sessionId: string, messageId: string, replacement?: string) {
  if (controllers.has(sessionId)) throw new Error('Hentikan generasi sebelum mengubah percakapan.');
  await repo.locked(`session:${sessionId}`, async () => {
    const session = await repo.get('sessions', sessionId);
    if (!session) throw new Error('Sesi tidak ditemukan.');
    const messages = await repo.forSession('messages', sessionId);
    const target = messages.find((m) => m.id === messageId);
    if (!target) return;
    const dependent = target.role === 'user' ? messages.filter((m) => m.replyTo === target.id) : [];
    const removed = new Set([target.id, ...dependent.map((m) => m.id)]);
    await repo.locked(`memory:${sessionId}`, async () => {
      const memoryOps = await invalidatedMemoryOperations(sessionId, removed);
      const keep = messages.filter((m) => !removed.has(m.id));
      await repo.transaction([
        ...(replacement !== undefined
          ? [putOp('messages', { ...target, content: replacement, editedAt: now(), updatedAt: now() })]
          : [{ type: 'delete' as const, table: 'messages' as const, id: target.id }]),
        ...dependent.map((m) => ({ type: 'delete' as const, table: 'messages' as const, id: m.id })),
        ...memoryOps,
        putOp('sessions', {
          ...session,
          continuityEpoch: session.continuityEpoch + 1,
          completedRounds:
            keep.filter((m) => m.role === 'assistant' && m.status === 'complete' && m.replyTo).length +
            (replacement !== undefined &&
            target.role === 'assistant' &&
            target.replyTo &&
            target.status === 'complete'
              ? 1
              : 0),
          updatedAt: now(),
        }),
      ]);
    });
  });
}
export async function regenerate(message: Message, settings: Settings) {
  if (!message.replyTo) throw new Error('Pembuka template bukan respons AI. Kirim pesan untuk melanjutkan.');
  const user = await repo.get('messages', message.replyTo, message.sessionId);
  if (!user) throw new Error('Pesan sumber tidak ditemukan.');
  const messages = await repo.forSession('messages', message.sessionId);
  if (messages.some((m) => m.createdAt > message.createdAt))
    throw new Error(
      'Regenerasi tersedia untuk respons terakhir. Buat cabang checkpoint untuk mengubah cerita sebelumnya.',
    );
  await sendMessage(message.sessionId, user.content, settings, user.mode, user, message);
}
