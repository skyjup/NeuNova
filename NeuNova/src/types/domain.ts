import { z } from 'zod';
import { MAX_STAGE_NUMBER } from './stages';
export const StageSchema = z.number().int().min(1).max(MAX_STAGE_NUMBER);

export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const stamp = () => ({ id: uid(), createdAt: now(), updatedAt: now() });
export const ProviderSchema = z.enum(['gemini', 'openrouter', 'groq']);
export type Provider = z.infer<typeof ProviderSchema>;
const id = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[\w:.\-]+$/);
const text = (max = 10000) => z.string().max(max);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Gunakan warna heksadesimal #RRGGBB.');
const time = z.string().datetime();
const base = z.object({ id, createdAt: time, updatedAt: time });
const scoped = base.extend({ sessionId: id });
export const ProfileSchema = z.object({
  name: text(80),
  avatar: text(300000).default(''),
  age: text(20).default(''),
  height: text(30).default(''),
  weight: text(30).default(''),
  description: text(750).default(''),
  metadata: z.record(z.string(), text(500)).default({}),
});
export type Profile = z.infer<typeof ProfileSchema>;
export const ProviderConfigSchema = z.object({
  model: text(160),
  fallbackModels: z.array(text(160)).max(8).default([]),
  enabled: z.boolean().default(true),
  inputPrice: z.number().nonnegative().optional(),
  outputPrice: z.number().nonnegative().optional(),
});
export const FeatureSchema = z.object({
  sceneDirector: z.boolean().default(true),
  naturalizer: z.boolean().default(true),
  selfReview: z.boolean().default(true),
  autonomy: z.boolean().default(true),
  boundaries: z.boolean().default(true),
  storyThreads: z.boolean().default(true),
  storyDice: z.boolean().default(true),
  resourceLedger: z.boolean().default(true),
  checkpoints: z.boolean().default(true),
});
export const EngineConfigSchema = z.object({
  routing: z.enum(['t1', 't1-t2', 't1-t3', 't1-t2-t3']).default('t1-t2-t3'),
  concurrency: z.number().int().min(1).max(4).default(2),
  providerConcurrency: z.number().int().min(1).max(2).default(1),
  contextBudget: z.number().int().min(1500).max(100000).default(12000),
  outputBudget: z.number().int().min(128).max(16000).default(1500),
  timeoutMs: z.number().int().min(5000).max(180000).default(60000),
  retries: z.number().int().min(0).max(3).default(1),
  longCadence: z.number().int().min(1).max(50).default(5),
  shortCadence: z.number().int().min(1).max(20).default(2),
  longCapacity: z.number().int().min(1).max(20).default(20),
  shortCapacity: z.number().int().min(1).max(5).default(5),
  loreLimit: z.number().int().min(1000).max(54000).default(54000),
  recentMessages: z.number().int().min(2).max(80).default(14),
  usageRetention: z.number().int().min(100).max(30000).default(3000),
  versionRetention: z.number().int().min(20).max(1000).default(100),
  backgroundJobs: z.boolean().default(true),
  simulationMinutes: z.number().int().min(1).max(180).default(10),
  features: FeatureSchema.default(() => FeatureSchema.parse({})),
});
export type EngineConfig = z.infer<typeof EngineConfigSchema>;
const themeCustom = z.object({
  background: color.default('#0c0c10'),
  surface: color.default('#15141b'),
  accent: color.default('#ad8bfa'),
  secondary: color.default('#8bbbb0'),
  text: color.default('#eeecf4'),
  border: color.default('#28252f'),
  fontSize: z.number().min(12).max(20).default(14),
  radius: z.number().min(0).max(28).default(14),
  font: z.enum(['Inter', 'serif', 'system-ui']).default('Inter'),
  intensity: z.number().min(0).max(1).default(0.15),
  transparency: z.number().min(0.2).max(1).default(1),
  blur: z.number().min(0).max(24).default(0),
  animation: z.enum(['full', 'reduced', 'none']).default('full'),
  wallpaper: text(1000000).default(''),
  chatStyle: z.enum(['editorial', 'bubbles']).default('editorial'),
});
export const CharacterFields = z.object({
  name: text(80),
  alias: text(80).default(''),
  age: text(30).default(''),
  appearance: text(4000).default(''),
  personality: text(6000).default(''),
  background: text(6000).default(''),
  occupation: text(100).default(''),
  motivations: text(3000).default(''),
  goals: text(3000).default(''),
  fears: text(2000).default(''),
  preferences: text(2000).default(''),
  behavior: text(3000).default(''),
  speechStyle: text(2000).default(''),
  relationships: text(4000).default(''),
  knowledge: text(4000).default(''),
  secrets: text(4000).default(''),
  conditions: text(2000).default(''),
  rules: text(4000).default(''),
  avatar: text(300000).default(''),
  color: color.default('#aa8ce8'),
  tags: z.array(text(40)).max(20).default([]),
});
const loreFields = z.object({
  title: text(160),
  category: text(80),
  content: text(54000),
  mandatory: z.boolean().default(false),
  keywords: z.array(text(80)).max(40).default([]),
  version: z.number().int().positive().default(1),
});
const memoryFields = z.object({
  layer: z.enum(['long', 'short']),
  category: text(80).default('fact'),
  content: text(3000),
  sourceMessageIds: z.array(id).max(100).default([]),
  sourceType: z.enum(['confirmed', 'belief', 'player', 'observation', 'interpretation']),
  confidence: z.number().min(0).max(1),
  status: z.enum(['active', 'archived', 'uncertain']).default('active'),
  version: z.number().int().positive().default(1),
  expiresAt: time.optional(),
  protected: z.boolean().default(false),
});
const memorySchema = scoped.extend(memoryFields.shape);
const nodeSchema = base.extend({
  provider: ProviderSchema,
  slot: StageSchema,
  model: text(160),
  task: text(100),
  enabled: z.boolean(),
  priority: z.number().int().min(0).max(100),
  timeoutMs: z.number().int().min(5000).max(180000),
  retries: z.number().int().min(0).max(3),
  tokenBudget: z.number().int().min(128).max(16000),
  status: z.enum(['READY', 'WORKING', 'PENDING', 'DISABLED', 'LIMIT', 'ERROR']),
  configuration: z.record(z.string(), z.union([z.string().max(500), z.number(), z.boolean()])).default({}),
});
export const StoryFields = z.object({
  title: text(120),
  description: text(2000),
  genre: text(60),
  cover: text(300000),
  tags: z.array(text(40)).max(20),
  author: text(80),
  version: text(30),
  opening: text(16000),
  setting: text(5000),
  characters: z.array(CharacterFields).max(30),
  lore: z.array(loreFields).max(100),
  relationships: z
    .array(
      z.object({
        fromName: text(80),
        toName: text(80),
        trust: z.number().min(-100).max(100),
        affinity: z.number().min(-100).max(100),
        label: text(80),
      }),
    )
    .max(100)
    .default([]),
  enginePreset: EngineConfigSchema.partial().optional(),
  rules: text(5000).default(''),
});
export const schemas = {
  sessions: base.extend({
    title: text(120),
    description: text(2000).default(''),
    genre: text(60).default('Original'),
    cover: text(300000).default(''),
    status: z.enum(['active', 'archived']),
    draft: text(20000).default(''),
    completedRounds: z.number().int().nonnegative().default(0),
    characterIds: z.array(id).max(100).default([]),
    aiOverrides: z.record(ProviderSchema, ProviderConfigSchema.optional()).optional(),
    engineOverrides: EngineConfigSchema.partial().optional(),
    lastActivity: time,
    parentId: id.optional(),
    boundaries: text(2000).default(''),
    threads: z
      .array(z.object({ id, title: text(200), resolved: z.boolean() }))
      .max(100)
      .default([]),
    resources: z
      .array(z.object({ id, name: text(80), quantity: z.number().finite() }))
      .max(100)
      .default([]),
    continuityEpoch: z.number().int().nonnegative().default(0),
  }),
  profiles: base.extend({ data: ProfileSchema }),
  session_profiles: scoped.extend({ data: ProfileSchema, useGlobal: z.boolean().default(false) }),
  characters: base.extend({ sessionId: id.optional(), ...CharacterFields.shape }),
  character_traits: scoped.extend({
    characterId: id,
    traits: z.record(z.string(), z.number().min(-1).max(1)),
    reason: text(1000),
  }),
  relationships: scoped.extend({
    fromId: id,
    toId: id,
    trust: z.number().min(-100).max(100),
    affinity: z.number().min(-100).max(100),
    label: text(80),
    evidence: z.array(id).max(100),
  }),
  messages: scoped.extend({
    role: z.enum(['user', 'assistant', 'system']),
    content: text(120000),
    status: z.enum(['complete', 'streaming', 'error', 'cancelled']),
    mode: z.enum(['rp', 'ooc']).default('rp'),
    replyTo: id.optional(),
    replacesId: id.optional(),
    model: text(160).optional(),
    provider: ProviderSchema.optional(),
    error: text(2000).optional(),
    reviews: z.array(text(300)).max(30).default([]),
    editedAt: time.optional(),
  }),
  lore_entries: scoped.extend({ ...loreFields.shape, linkId: id.optional() }),
  lore_categories: scoped.extend({ name: text(80), order: z.number().int() }),
  lore_versions: scoped.extend({
    entryId: id,
    title: text(160),
    category: text(80),
    content: text(54000),
    mandatory: z.boolean().default(false),
    keywords: z.array(text(80)).max(40).default([]),
    version: z.number().int(),
    reason: text(300),
  }),
  long_memories: memorySchema,
  short_memories: memorySchema,
  memory_versions: scoped.extend({
    memoryId: id,
    layer: z.enum(['long', 'short']),
    before: memorySchema.nullable(),
    after: memorySchema.nullable(),
    reason: text(2000),
    provider: z.union([ProviderSchema, z.literal('manual')]),
    changeType: z.enum(['add', 'update', 'archive', 'restore', 'expire']),
  }),
  memory_logs: scoped.extend({ memoryId: id, versionId: id, changeType: text(40), reason: text(2000) }),
  world_states: scoped.extend({
    minute: z.number().int().nonnegative(),
    day: z.number().int().positive(),
    location: text(160),
    environment: text(1000),
    conditions: z.array(text(300)).max(100),
    lastTickAt: time,
    paused: z.boolean().default(false),
  }),
  npc_states: scoped.extend({
    characterId: id,
    location: text(160),
    activity: text(500),
    emotion: text(120),
    knownFacts: z.array(z.object({ fact: text(1000), source: text(200), learnedAt: time })).max(300),
    goal: text(500),
    traits: z.record(z.string(), z.number().min(-1).max(1)).default({}),
  }),
  npc_schedules: scoped.extend({
    characterId: id,
    entries: z
      .array(
        z.object({
          start: z.number().int().min(0).max(1439),
          end: z.number().int().min(0).max(1440),
          location: text(160),
          activity: text(500),
        }),
      )
      .max(48),
  }),
  world_events: scoped.extend({
    title: text(160),
    description: text(3000),
    dueMinute: z.number().int().nonnegative(),
    state: z.enum(['pending', 'occurred', 'dismissed']),
    effects: z
      .array(
        z.object({
          characterId: id.optional(),
          location: text(160).optional(),
          activity: text(500).optional(),
          condition: text(300).optional(),
        }),
      )
      .max(30),
    sourceMessageId: id.optional(),
  }),
  ai_configs: base.extend({ sessionId: id.optional(), engine: EngineConfigSchema }),
  api_providers: base.extend({
    provider: ProviderSchema,
    stage: StageSchema.optional(),
    scope: id.optional(),
    status: z.enum(['untested', 'ready', 'error']),
    modelIds: z.array(text(160)).max(5000),
    testedAt: time.optional(),
    error: text(2000).optional(),
    latency: z.number().nonnegative().optional(),
  }),
  node_configs: nodeSchema,
  token_usage: scoped.extend({
    provider: ProviderSchema,
    stage: StageSchema.optional(),
    model: text(160),
    task: text(100),
    input: z.number().nonnegative(),
    output: z.number().nonnegative(),
    total: z.number().nonnegative(),
    cached: z.number().nonnegative().default(0),
    estimated: z.boolean(),
    cost: z.number().nonnegative().optional(),
    costType: z.enum(['reported', 'estimated', 'unknown']),
    durationMs: z.number().nonnegative(),
    requestId: id,
  }),
  request_logs: scoped.extend({
    provider: ProviderSchema,
    stage: StageSchema.optional(),
    model: text(160),
    task: text(100),
    status: z.enum(['success', 'error', 'cancelled']),
    error: text(2000).optional(),
    durationMs: z.number().nonnegative(),
    attempt: z.number().int(),
    nodeId: id.optional(),
  }),
  task_queue: scoped.extend({
    provider: ProviderSchema,
    task: z.enum(['long-memory', 'short-memory']),
    status: z.enum(['pending', 'working', 'complete', 'failed', 'cancelled']),
    round: z.number().int(),
    epoch: z.number().int().default(0),
    attempts: z.number().int().default(0),
    error: text(2000).optional(),
    sourceMessageIds: z.array(id).max(200),
  }),
  imported_assets: base.extend({
    kind: z.enum(['story', 'lore', 'collection']),
    data: StoryFields,
    builtin: z.boolean().default(false),
  }),
  themes: base.extend({ name: text(80), values: themeCustom }),
  app_settings: base.extend({
    theme: z.enum(['midnight', 'obsidian', 'celestial', 'violet', 'light', 'custom']),
    customTheme: themeCustom,
    providers: z.object({
      gemini: ProviderConfigSchema,
      openrouter: ProviderConfigSchema,
      groq: ProviderConfigSchema,
    }),
    engine: EngineConfigSchema,
    consent: z.boolean().default(false),
    sidebarCollapsed: z.boolean().default(false),
  }),
  backups: base.extend({
    name: text(120),
    type: z.enum(['full', 'session', 'checkpoint']),
    sessionId: id.optional(),
    size: z.number().nonnegative(),
    data: text(12000000).optional(),
  }),
} as const;
export type TableName = keyof typeof schemas;
export type Entities = { [K in TableName]: z.infer<(typeof schemas)[K]> };
export type Entity<K extends TableName> = Entities[K];
export type Session = Entity<'sessions'>;
export type Message = Entity<'messages'>;
export type Character = Entity<'characters'>;
export type LoreEntry = Entity<'lore_entries'>;
export type Memory = Entity<'long_memories'>;
export type Settings = Entity<'app_settings'>;
export type NodeConfig = Entity<'node_configs'>;
export type Story = Entity<'imported_assets'>;
export const TABLES = Object.keys(schemas) as TableName[];
export const SESSION_TABLES: TableName[] = [
  'session_profiles',
  'characters',
  'character_traits',
  'relationships',
  'messages',
  'lore_entries',
  'lore_categories',
  'lore_versions',
  'long_memories',
  'short_memories',
  'memory_versions',
  'memory_logs',
  'world_states',
  'npc_states',
  'npc_schedules',
  'world_events',
  'ai_configs',
  'token_usage',
  'request_logs',
  'task_queue',
  'backups',
];
export const OPTIONAL_SCOPE: TableName[] = ['characters', 'ai_configs', 'backups'];
export function parseEntity<K extends TableName>(table: K, value: unknown): Entity<K> {
  return schemas[table].parse(value) as Entity<K>;
}
