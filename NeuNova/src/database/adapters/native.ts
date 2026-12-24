import { registerPlugin } from '@capacitor/core';
import type { Entity, TableName } from '../../types/domain';
import type { Operation, StorageDriver } from '../driver';
interface NativeStore {
  get(options: { table: string; id: string }): Promise<{ value?: string }>;
  list(options: { table: string; sessionId?: string }): Promise<{ values: string[] }>;
  commit(options: { operations: string }): Promise<void>;
}
const NativeDB = registerPlugin<NativeStore>('NeuNovaDatabase');
export class SQLiteDriver implements StorageDriver {
  async get<K extends TableName>(table: K, id: string): Promise<Entity<K> | undefined> {
    const { value } = await NativeDB.get({ table, id });
    return value ? (JSON.parse(value) as Entity<K>) : undefined;
  }
  async list<K extends TableName>(table: K, sessionId?: string): Promise<Entity<K>[]> {
    const { values } = await NativeDB.list({ table, sessionId });
    return values.map((v) => JSON.parse(v) as Entity<K>);
  }
  async commit(operations: Operation[]) {
    if (operations.length) await NativeDB.commit({ operations: JSON.stringify(operations) });
  }
  async close() {
    /* native connection follows the activity lifecycle */
  }
}
