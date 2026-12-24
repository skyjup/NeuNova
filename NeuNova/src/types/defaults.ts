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
export const PRIMARY_TASKS: Record<Provider, string> = {
  gemini: 'narration',
  openrouter: 'long-memory',
  groq: 'short-memory',
};
/** Keep persisted alpha.1 IDs compatible. UI uses T{slot} + provider, not this legacy internal prefix. */
export const stageNodeId = (provider: Provider, stage: number) =>
  `T${PROVIDERS.indexOf(provider) + 1}-${String(stage).padStart(2, '0')}`;
export const stageNodeLabel = (node: Pick<NodeConfig, 'provider' | 'slot'>) =>
  `T${node.slot} · ${PROVIDER_NAMES[node.provider]}`;
export function makeStageNode(
  settings: Settings,
  provider: Provider,
  stage: number,
  enabled = false,
): NodeConfig {
  return schemas.node_configs.parse({
    ...stamp(),
    id: stageNodeId(provider, stage),
    provider,
    slot: stage,
    model: settings.providers[provider].model,
    task: PRIMARY_TASKS[provider],
    enabled,
    priority: 50,
    timeoutMs: 60000,
    retries: 1,
    tokenBudget: provider === 'gemini' ? 1500 : 2200,
    status: enabled ? 'READY' : 'DISABLED',
    configuration: {},
  });
}
export function defaultNodes(settings: Settings, count = 13): NodeConfig[] {
  if (!Number.isInteger(count) || count < 1 || count > 1000)
    throw new Error('Jumlah stage template tidak valid.');
  return PROVIDERS.flatMap((provider) =>
    Array.from({ length: count }, (_, index) => makeStageNode(settings, provider, index + 1, index === 0)),
  );
}
