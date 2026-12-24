import type { Message, Session, Entity } from '../../types/domain';
export function sceneDirection(messages: Message[]): string {
  const recent = messages.filter((m) => m.status === 'complete').slice(-6);
  const questions = recent.filter((m) => m.role === 'assistant' && m.content.includes('?')).length;
  const lengths = recent.filter((m) => m.role === 'assistant').map((m) => m.content.length);
  if (questions >= 2)
    return 'Pacing: avoid ending every turn with a question. Offer a small observable development without deciding player actions.';
  if (lengths.length && lengths.reduce((a, b) => a + b, 0) / lengths.length > 2000)
    return 'Pacing: allow breathing room. Use a shorter concrete scene, no recap.';
  return 'Pacing: follow the established scene. Do not force conflict, romance or a scene transition.';
}
export function repetitiveOpenings(messages: Message[]) {
  const openings = messages
    .filter((m) => m.role === 'assistant' && m.status === 'complete')
    .slice(-5)
    .map((m) =>
      m.content
        .replace(/[*"\n]/g, '')
        .trim()
        .split(/\s+/)
        .slice(0, 7)
        .join(' '),
    );
  return openings.length ? `Vary syntax; do not repeat these recent openings: ${openings.join(' | ')}` : '';
}
export function reviewResponse(text: string, memories: string[], previous: Message[]): string[] {
  const warnings: string[] = [];
  if (
    /\b(you (feel|decide|say|think|walk|nod|realize)|kamu (merasa|memutuskan|berkata|berpikir|berjalan|mengangguk|menyadari))\b/i.test(
      text,
    )
  )
    warnings.push('Kemungkinan mengambil alih pemain. Tinjau narasi ini; pemeriksaan bersifat heuristik.');
  const start = text.slice(0, 100).trim();
  if (previous.some((m) => m.role === 'assistant' && m.content.startsWith(start)))
    warnings.push('Pembuka berulang terdeteksi.');
  if (/\b(as an ai|sebagai ai|language model)\b/i.test(text))
    warnings.push('Kemungkinan keluar dari gaya roleplay.');
  const negative = /\b(tidak|bukan|not|never|no)\b/i;
  const terms = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N} ]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 3 && !negative.test(t));
  if (
    memories.some((m) => {
      const a = terms(m);
      return (
        a.length > 2 &&
        a.filter((t) => text.toLowerCase().includes(t)).length / a.length > 0.8 &&
        negative.test(m) !== negative.test(text)
      );
    })
  )
    warnings.push(
      'Potensi kontradiksi dengan memori. Pemeriksaan lokal terbatas; konfirmasi fakta melalui OOC.',
    );
  for (const memory of memories)
    if (memory.length > 25 && text.toLowerCase().includes(memory.toLowerCase())) {
      warnings.push('Pengulangan memori secara harfiah.');
      break;
    }
  return warnings;
}
export function boundaryInstructions(session: Session): string {
  return session.boundaries
    ? `USER-DEFINED CONTENT BOUNDARIES: ${session.boundaries}\nRespect these limits. When a scene reaches a boundary, fade out or ask out-of-character for clarification. Never infer consent.`
    : '';
}
export function threadsContext(session: Session): string {
  return session.threads.filter((t) => !t.resolved).length
    ? `Open story threads (not mandatory outcomes):\n${session.threads
        .filter((t) => !t.resolved)
        .map((t) => `- ${t.title}`)
        .join('\n')}`
    : '';
}
export function resourcesContext(session: Session): string {
  return session.resources.length
    ? `Authoritative resource ledger (do not invent spending/gains):\n${session.resources.map((r) => `${r.name}: ${r.quantity}`).join('\n')}`
    : '';
}
export function narrativeRecall(events: Entity<'world_events'>[], query: string) {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 3);
  return events
    .filter((e) => e.state === 'occurred')
    .map((e) => ({
      e,
      score: terms.filter((t) => `${e.title} ${e.description}`.toLowerCase().includes(t)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.e);
}
export function rollDie(sides: number, threshold?: number, sample?: number) {
  if (threshold !== undefined && (!Number.isInteger(threshold) || threshold < 1 || threshold > sides))
    throw new Error('Ambang harus berada dalam rentang sisi dadu.');
  if (!Number.isInteger(sides) || sides < 2 || sides > 1000)
    throw new Error('Dadu harus memiliki 2–1000 sisi.');
  const max = 0x100000000 - (0x100000000 % sides);
  let n = sample ?? crypto.getRandomValues(new Uint32Array(1))[0];
  if (sample === undefined) while (n >= max) n = crypto.getRandomValues(new Uint32Array(1))[0];
  const result = (n % sides) + 1;
  return { sides, result, ...(threshold !== undefined ? { success: result >= threshold } : {}) };
}
