import { Capacitor } from '@capacitor/core';
import { IndexedDBDriver } from '../adapters/indexeddb';
import { SQLiteDriver } from '../adapters/native';
import type { Operation, StorageDriver } from '../driver';
import { OPTIONAL_SCOPE, SESSION_TABLES, parseEntity, type Entity, type TableName } from '../../types/domain';
export class Repository {
  private listeners = new Set<() => void>();
  private tail: Promise<unknown> = Promise.resolve();
  private channel?: BroadcastChannel;
  constructor(
    readonly driver: StorageDriver,
    broadcast = false,
  ) {
    if (broadcast && typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('neunova-data-changed');
      this.channel.onmessage = () => this.changed();
    }
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private changed() {
    for (const fn of this.listeners) fn();
  }
  async get<K extends TableName>(table: K, id: string, sessionId?: string): Promise<Entity<K> | undefined> {
    if (SESSION_TABLES.includes(table) && !OPTIONAL_SCOPE.includes(table) && !sessionId)
      throw new Error(`Session scope required for ${table}`);
    const record = await this.driver.get(table, id);
    if (record && sessionId && (!('sessionId' in record) || record.sessionId !== sessionId))
      throw new Error('Akses lintas sesi ditolak.');
    return record ? parseEntity(table, record) : undefined;
  }
  async all<K extends TableName>(table: K): Promise<Entity<K>[]> {
    if (SESSION_TABLES.includes(table) && !OPTIONAL_SCOPE.includes(table))
      throw new Error(`Session scope required for ${table}`);
    const values = (await this.driver.list(table)).map((v) => parseEntity(table, v));
    return OPTIONAL_SCOPE.includes(table)
      ? values.filter((v) => !('sessionId' in v) || !v.sessionId)
      : values;
  }
  async forSession<K extends TableName>(table: K, sessionId: string): Promise<Entity<K>[]> {
    if (!sessionId || !SESSION_TABLES.includes(table)) throw new Error('Invalid session query');
    return (await this.driver.list(table, sessionId)).map((v) => parseEntity(table, v));
  }
  async put<K extends TableName>(table: K, value: Entity<K>): Promise<void> {
    await this.transaction([{ type: 'put', table, value }]);
  }
  async remove<K extends TableName>(table: K, id: string, sessionId?: string) {
    const existing = await this.get(table, id, sessionId);
    if (!existing) return;
    await this.transaction([{ type: 'delete', table, id }]);
  }
  transaction(operations: Operation[]): Promise<void> {
    const job = this.tail.then(async () => {
      const ops: Operation[] = operations.map((op) =>
        op.type === 'put' ? { ...op, value: parseEntity(op.table, op.value) } : op,
      );
      const staged = new Set(
        ops
          .filter((op) => op.type === 'put' && op.table === 'sessions')
          .map((op) => (op.type === 'put' ? op.value.id : '')),
      );
      for (const op of ops)
        if (op.type === 'put' && 'sessionId' in op.value && op.value.sessionId) {
          if (!staged.has(op.value.sessionId) && !(await this.driver.get('sessions', op.value.sessionId)))
            throw new Error('Sesi induk tidak ditemukan. Perubahan dibatalkan.');
        }
      await this.driver.commit(ops);
      this.changed();
      this.channel?.postMessage('changed');
    });
    this.tail = job.catch(() => undefined);
    return job;
  }
  /** Serializes read-modify-write domain commands in this runtime. Multi-tab browser access uses Web Locks. */
  async locked<T>(scope: string, action: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks)
      return navigator.locks.request(`neunova:${scope}`, action);
    const previous = this.locks.get(scope) ?? Promise.resolve();
    const current = previous.then(action, action);
    this.locks.set(scope, current);
    try {
      return await current;
    } finally {
      if (this.locks.get(scope) === current) this.locks.delete(scope);
    }
  }
  private locks = new Map<string, Promise<unknown>>();
}
export const repo = new Repository(
  Capacitor.isNativePlatform() ? new SQLiteDriver() : new IndexedDBDriver(),
  true,
);
export const putOp = <K extends TableName>(table: K, value: Entity<K>): Operation => ({
  type: 'put',
  table,
  value,
});
