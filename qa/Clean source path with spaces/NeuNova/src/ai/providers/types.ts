import type { Provider } from '../../types/domain';
export interface PromptMessage {
  role: 'user' | 'assistant';
  content: string;
}
export interface AIRequest {
  provider: Provider;
  model: string;
  key: string;
  system: string;
  messages: PromptMessage[];
  outputBudget: number;
  signal: AbortSignal;
  onChunk?: (text: string) => void;
}
export interface AIUsage {
  input: number;
  output: number;
  total: number;
  cached: number;
  estimated: boolean;
  cost?: number;
  costType: 'reported' | 'estimated' | 'unknown';
}
export interface AIResult {
  text: string;
  usage: AIUsage;
  finishReason?: string;
}
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status = 0,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}
export function estimateTokens(text: string) {
  let units = 0;
  for (const char of text) units += char.codePointAt(0)! > 255 ? 0.65 : 0.26;
  return Math.max(1, Math.ceil(units));
}
