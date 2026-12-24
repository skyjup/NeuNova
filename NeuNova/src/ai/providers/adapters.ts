import { z } from 'zod';
import { redact } from '../../core/security/redact';
import { ProviderError, estimateTokens, type AIRequest, type AIResult, type AIUsage } from './types';
import { readSSE } from './sse';
import type { Provider } from '../../types/domain';
const openAIChunk = z.object({
  choices: z
    .array(
      z.object({
        delta: z.object({ content: z.string().nullable().optional() }).optional(),
        message: z.object({ content: z.string().nullable().optional() }).optional(),
        finish_reason: z.string().nullable().optional(),
      }),
    )
    .optional(),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
      total_tokens: z.number().optional(),
      cost: z.number().optional(),
      prompt_tokens_details: z.object({ cached_tokens: z.number().optional() }).optional(),
    })
    .nullable()
    .optional(),
  x_groq: z
    .object({
      usage: z
        .object({ prompt_tokens: z.number(), completion_tokens: z.number(), total_tokens: z.number() })
        .optional(),
    })
    .optional(),
  error: z
    .object({ message: z.string().optional(), code: z.union([z.string(), z.number()]).optional() })
    .optional(),
});
const geminiChunk = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })),
          })
          .optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
      totalTokenCount: z.number().optional(),
      cachedContentTokenCount: z.number().optional(),
      thoughtsTokenCount: z.number().optional(),
    })
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  error: z.object({ message: z.string().optional(), code: z.number().optional() }).optional(),
});
const endpoints: Record<Provider, string> = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
};
async function checked(response: Response) {
  if (response.ok) return response;
  let detail = response.statusText;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body) {
      const error = body.error;
      if (error && typeof error === 'object' && 'message' in error) detail = String(error.message);
    }
  } catch {
    /* HTTP status is still useful */
  }
  throw new ProviderError(
    `HTTP ${response.status}: ${redact(detail)}`,
    response.status,
    response.status === 429 || response.status >= 500,
  );
}
export function parseChunk(
  provider: Provider,
  raw: unknown,
): { text: string; usage?: AIUsage; finishReason?: string } {
  if (provider === 'gemini') {
    const parsed = geminiChunk.parse(raw);
    if (parsed.error)
      throw new ProviderError(
        parsed.error.message ?? 'Gemini mengembalikan kesalahan.',
        parsed.error.code,
        parsed.error.code === 429 || (parsed.error.code ?? 0) >= 500,
      );
    if (parsed.promptFeedback?.blockReason)
      throw new ProviderError(`Permintaan diblokir provider: ${parsed.promptFeedback.blockReason}`);
    const text =
      parsed.candidates?.[0]?.content?.parts
        .filter((p) => !p.thought)
        .map((p) => p.text ?? '')
        .join('') ?? '';
    const u = parsed.usageMetadata;
    const input = u?.promptTokenCount ?? 0,
      output = (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0);
    return {
      text,
      finishReason: parsed.candidates?.[0]?.finishReason,
      ...(u
        ? {
            usage: {
              input,
              output,
              total: u.totalTokenCount ?? input + output,
              cached: u.cachedContentTokenCount ?? 0,
              estimated: u.promptTokenCount === undefined || u.candidatesTokenCount === undefined,
              costType: 'unknown' as const,
            },
          }
        : {}),
    };
  }
  const parsed = openAIChunk.parse(raw);
  if (parsed.error) {
    const code = Number(parsed.error.code) || 0;
    throw new ProviderError(
      parsed.error.message ?? 'Provider mengembalikan kesalahan.',
      code,
      code === 429 || code >= 500,
    );
  }
  const u = parsed.usage ?? parsed.x_groq?.usage;
  const input = u?.prompt_tokens ?? 0,
    output = u?.completion_tokens ?? 0;
  const cost = u && 'cost' in u ? u.cost : undefined;
  const cached = u && 'prompt_tokens_details' in u ? (u.prompt_tokens_details?.cached_tokens ?? 0) : 0;
  return {
    text: parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '',
    finishReason: parsed.choices?.[0]?.finish_reason ?? undefined,
    ...(u
      ? {
          usage: {
            input,
            output,
            total: u.total_tokens ?? input + output,
            cached,
            estimated: u.prompt_tokens === undefined || u.completion_tokens === undefined,
            cost,
            costType: cost !== undefined ? ('reported' as const) : ('unknown' as const),
          },
        }
      : {}),
  };
}
export async function generate(request: AIRequest): Promise<AIResult> {
  const { provider, key, system, messages, model, outputBudget, signal, onChunk } = request;
  const stream = !!onChunk;
  let url: string;
  let body: object;
  let headers: Record<string, string>;
  if (provider === 'gemini') {
    url = `${endpoints.gemini}/models/${encodeURIComponent(model.replace(/^models\//, ''))}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
    headers = { 'Content-Type': 'application/json', 'x-goog-api-key': key };
    body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      generationConfig: { maxOutputTokens: outputBudget },
    };
  } else {
    url = `${endpoints[provider]}/chat/completions`;
    headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` };
    body = {
      model,
      messages: [{ role: 'system', content: system }, ...messages],
      max_tokens: outputBudget,
      stream,
      ...(provider === 'groq' && stream ? { stream_options: { include_usage: true } } : {}),
    };
  }
  let response: Response;
  try {
    response = await checked(
      await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal }),
    );
  } catch (error) {
    if (signal.aborted || error instanceof ProviderError) throw error;
    throw new ProviderError(
      'Koneksi provider gagal. Periksa internet, CORS, atau firewall. Kunci dan pesan tidak dicatat di log.',
      0,
      true,
    );
  }
  let text = '',
    usage: AIUsage | undefined,
    finishReason: string | undefined;
  if (stream) {
    if (!response.body) throw new ProviderError('Provider tidak mengirim stream.');
    for await (const raw of readSSE(response.body, signal)) {
      if (raw === '[DONE]') break;
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new ProviderError('Data stream provider tidak valid. Respons parsial dipertahankan.');
      }
      const parsed = parseChunk(provider, json);
      if (parsed.text) {
        if (text.length + parsed.text.length > 120000)
          throw new ProviderError(
            'Respons provider melebihi batas aman 120.000 karakter; hentikan atau turunkan anggaran output.',
          );
        text += parsed.text;
        onChunk?.(parsed.text);
      }
      if (parsed.usage) usage = parsed.usage;
      if (parsed.finishReason) finishReason = parsed.finishReason;
    }
  } else {
    const parsed = parseChunk(provider, await response.json());
    text = parsed.text;
    usage = parsed.usage;
    finishReason = parsed.finishReason;
  }
  if (text.length > 120000) throw new ProviderError('Respons provider melebihi batas aman 120.000 karakter.');
  if (!text.trim())
    throw new ProviderError(`Provider mengirim respons kosong${finishReason ? ` (${finishReason})` : ''}.`);
  if (!usage) {
    const input = estimateTokens(system + messages.map((m) => m.content).join('\n'));
    const output = estimateTokens(text);
    usage = { input, output, total: input + output, cached: 0, estimated: true, costType: 'unknown' };
  }
  return { text, usage, finishReason };
}
export async function listModels(provider: Provider, key: string, signal: AbortSignal): Promise<string[]> {
  const headers: Record<string, string> =
    provider === 'gemini' ? { 'x-goog-api-key': key } : { Authorization: `Bearer ${key}` };
  const ids: string[] = [];
  let next = '';
  for (let page = 0; page < 10; page++) {
    const response = await checked(
      await fetch(
        `${endpoints[provider]}/models${provider === 'gemini' ? `?pageSize=1000${next ? `&pageToken=${encodeURIComponent(next)}` : ''}` : ''}`,
        { headers, signal },
      ),
    );
    const raw = z
      .object({
        models: z
          .array(z.object({ name: z.string(), supportedGenerationMethods: z.array(z.string()).optional() }))
          .optional(),
        data: z.array(z.object({ id: z.string() })).optional(),
        nextPageToken: z.string().optional(),
      })
      .parse(await response.json());
    ids.push(
      ...(provider === 'gemini'
        ? (raw.models ?? [])
            .filter(
              (m) =>
                !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'),
            )
            .map((m) => m.name.replace(/^models\//, ''))
        : (raw.data ?? []).map((m) => m.id)),
    );
    next = raw.nextPageToken ?? '';
    if (!next || provider !== 'gemini') break;
  }
  if (!ids.length) throw new ProviderError('Daftar model kosong. Periksa akses akun provider.');
  return [...new Set(ids)].sort();
}
