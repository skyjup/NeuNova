import type { Entities, Entity, TableName } from '../types/domain';
export type Operation =
  | { type: 'put'; table: TableName; value: Entities[TableName] }
  | { type: 'delete'; table: TableName; id: string };
export interface StorageDriver {
  get<K extends TableName>(table: K, id: string): Promise<Entity<K> | undefined>;
  list<K extends TableName>(table: K, sessionId?: string): Promise<Entity<K>[]>;
  commit(operations: Operation[]): Promise<void>;
  close(): Promise<void>;
}
