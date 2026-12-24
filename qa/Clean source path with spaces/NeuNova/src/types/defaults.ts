import { EngineConfigSchema, schemas, stamp, type Settings, type NodeConfig, type Provider } from './domain';
export const PROVIDERS: Provider[] = ['gemini', 'openrouter', 'groq'];
export const PROVIDER_NAMES = { gemini: 'Gemini', openrouter: 'OpenRouter', groq: 'Groq' };
export const PROVIDER_ROLES = {
  gemini: 'Narator utama',
  openrouter: 'Memori jangka panjang',
  groq: 'Analisis & memori sementara',
};
export const defaultSettings = (): Settings =>
  schemas.app_settings.parse({
    ...stamp(),
    id: 'settings',
    theme: 'midnight',
    customTheme: {},
    engine: {},
    consent: false,
    providers: {
      gemini: { model: 'gemini-3.5-flash-lite', fallbackModels: ['gemini-3.1-flash-lite'], enabled: true },
      openrouter: { model: 'openrouter/free', enabled: true },
      groq: { model: 'openai/gpt-oss-20b', enabled: true },
    },
  });
export const defaultEngine = () => EngineConfigSchema.parse({});
const tasks: Record<Provider, string[]> = {
  gemini: [
    'narration',
    'dialogue',
    'scene',
    'revision',
    'character-response',
    'transition',
    'atmosphere',
    'opening',
    'recall-narration',
    'scene-resolution',
    'epilogue',
    'custom-12',
    'custom-13',
  ],
  openrouter: [
    'long-memory',
    'consolidation',
    'validation',
    'contradiction',
    'classification',
    'retrieval',
    'prioritization',
    'fact-check',
    'memory-merge',
    'memory-revision',
    'provenance',
    'custom-12',
    'custom-13',
  ],
  groq: [
    'short-memory',
    'emotion',
    'intent',
    'continuity',
    'behavior',
    'relationship',
    'scene-state',
    'temporary-details',
    'knowledge-check',
    'self-review',
    'context-classification',
    'custom-12',
    'custom-13',
  ],
};
export function defaultNodes(settings: Settings): NodeConfig[] {
  return PROVIDERS.flatMap((provider, index) =>
    tasks[provider].map((task, slot) => ({
      ...stamp(),
      id: `T${index + 1}-${String(slot + 1).padStart(2, '0')}`,
      provider,
      slot: slot + 1,
      model: settings.providers[provider].model,
      task,
      enabled: slot === 0,
      priority: 100 - slot,
      timeoutMs: 60000,
      retries: 1,
      tokenBudget: provider === 'gemini' ? 1500 : 2200,
      status: slot === 0 ? ('READY' as const) : ('DISABLED' as const),
      configuration: {},
    })),
  );
}
