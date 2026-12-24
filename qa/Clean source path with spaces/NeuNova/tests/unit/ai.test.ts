import { describe, expect, test } from 'vitest';
import { readSSE } from '../../src/ai/providers/sse';
import { parseChunk } from '../../src/ai/providers/adapters';
import { estimateTokens } from '../../src/ai/providers/types';
import { reviewResponse, rollDie } from '../../src/ai/features/narrative';
import { safeImage, validatePackage } from '../../src/import-export/packages';
import { registerSecret, redact } from '../../src/core/security/redact';
import { likelyContradiction } from '../../src/memory/engine';
import { scheduleAt } from '../../src/world/engine';
describe('Provider safety and intelligence', () => {
  test('SSE handles split UTF8, CRLF, comments and multiline data', async () => {
    const bytes = new TextEncoder().encode(
      ': ping\r\ndata: {"t":"é"}\r\n\r\ndata: line1\ndata: line2\n\ndata: [DONE]\n\n',
    );
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3));
        c.close();
      },
    });
    const events = [];
    for await (const e of readSSE(stream)) events.push(e);
    expect(events).toEqual(['{"t":"é"}', 'line1\nline2', '[DONE]']);
  });
  test('Gemini does not expose thought parts, uses actual metadata', () => {
    const chunk = parseChunk('gemini', {
      candidates: [{ content: { parts: [{ text: 'private', thought: true }, { text: 'Hello' }] } }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 4, totalTokenCount: 14 },
    });
    expect(chunk.text).toBe('Hello');
    expect(chunk.usage?.estimated).toBe(false);
    expect(chunk.usage?.total).toBe(14);
  });
  test('OpenRouter streaming usage retains reported cost', () => {
    const chunk = parseChunk('openrouter', {
      choices: [],
      usage: { prompt_tokens: 20, completion_tokens: 5, cost: 0.004 },
    });
    expect(chunk.usage?.costType).toBe('reported');
    expect(chunk.usage?.cost).toBe(0.004);
  });
  test('Groq x_groq usage accepted', () => {
    expect(
      parseChunk('groq', {
        choices: [{ delta: { content: 'ok' } }],
        x_groq: { usage: { prompt_tokens: 2, completion_tokens: 1, total_tokens: 3 } },
      }).usage?.total,
    ).toBe(3);
  });
  test('Malformed provider responses rejected', () => {
    expect(() => parseChunk('gemini', { candidates: 'oops' })).toThrow();
    expect(() => parseChunk('groq', { error: { message: 'rate limited' } })).toThrow('rate limited');
  });
  test('token estimate is not character count', () => {
    expect(estimateTokens('a'.repeat(100))).toBeLessThan(100);
  });
  test('player-agency heuristic flags obvious violations', () => {
    expect(reviewResponse('Kamu memutuskan untuk pergi.', [], [])).toHaveLength(1);
    expect(reviewResponse('Lyra menatap pintu.', [], [])).toHaveLength(0);
  });
  test('memory negation contradiction remains uncertain', () => {
    expect(likelyContradiction('Lyra percaya Rowan', 'Lyra tidak percaya Rowan')).toBe(true);
  });
  test('overnight NPC schedules work', () => {
    expect(scheduleAt([{ start: 1320, end: 360, location: 'home', activity: 'rest' }], 120)?.activity).toBe(
      'rest',
    );
    expect(scheduleAt([{ start: 1320, end: 360, location: 'home', activity: 'rest' }], 700)).toBeUndefined();
  });
  test('dice bounded, invalid sides rejected', () => {
    expect(rollDie(20, 10, 19)).toEqual({ sides: 20, result: 20, success: true });
    expect(() => rollDie(1)).toThrow();
  });
  test('keys are redacted even in provider errors', () => {
    registerSecret('very-sensitive-key');
    expect(redact('failure very-sensitive-key')).toBe('failure [REDACTED]');
  });
  test('remote image tracking and traversal rejected', () => {
    expect(safeImage('https://evil.example/pixel')).toBe('/assets/aetherfall.jpg');
    expect(safeImage('/assets/../secret')).toBe('/assets/aetherfall.jpg');
  });
  test('unsupported and malformed imports fail', () => {
    expect(() => validatePackage('{')).toThrow();
    expect(() => validatePackage(JSON.stringify({ format: 'neunova', schemaVersion: 999 }))).toThrow();
    expect(() =>
      validatePackage(
        JSON.stringify({
          format: 'neunova',
          schemaVersion: 1,
          appVersion: '1',
          name: 'x',
          kind: 'full',
          exportedAt: new Date().toISOString(),
          records: { credentials: [] },
        }),
      ),
    ).toThrow('tidak dikenal');
  });
});

test('partial provider usage is not mislabeled as exact', () => {
  expect(parseChunk('gemini', { usageMetadata: { promptTokenCount: 10 } }).usage?.estimated).toBe(true);
  expect(parseChunk('openrouter', { usage: { prompt_tokens: 10 } }).usage?.estimated).toBe(true);
});

test('aborting an idle SSE reader cancels pending I/O promptly', async () => {
  const controller = new AbortController();
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    cancel() {
      cancelled = true;
    },
  });
  const reader = readSSE(stream, controller.signal);
  const pending = reader.next();
  controller.abort(new DOMException('stopped', 'AbortError'));
  await expect(pending).rejects.toThrow('stopped');
  expect(cancelled).toBe(true);
});
test('JSON errors embedded in successful HTTP responses retain retry classification', () => {
  for (const provider of ['gemini', 'openrouter', 'groq'] as const) {
    try {
      parseChunk(provider, { error: { code: 429, message: 'rate limited fixture' } });
      throw new Error('did not reject');
    } catch (error) {
      expect(error).toMatchObject({ status: 429, retryable: true });
    }
  }
});
