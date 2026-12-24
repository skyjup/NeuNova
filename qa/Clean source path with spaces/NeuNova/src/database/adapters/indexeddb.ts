import { openDB, type IDBPDatabase } from 'idb';
import { TABLES, SESSION_TABLES, type Entity, type TableName } from '../../types/domain';
import type { Operation, StorageDriver } from '../driver';
export class IndexedDBDriver implements StorageDriver {
  private connection?: Promise<IDBPDatabase>;
  constructor(private readonly name = 'neunova-local') {}
  private db() {
    return (this.connection ??= openDB(this.name, 2, {
      upgrade(db, oldVersion, _newVersion, tx) {
        for (const table of TABLES) {
          const store = db.objectStoreNames.contains(table)
            ? tx.objectStore(table)
            : db.createObjectStore(table, { keyPath: 'id' });
          if (!store.indexNames.contains('updatedAt')) store.createIndex('updatedAt', 'updatedAt');
          if (SESSION_TABLES.includes(table) && !store.indexNames.contains('sessionId'))
            store.createIndex('sessionId', 'sessionId');
          if (oldVersion < 2 && table === 'messages' && !store.indexNames.contains('sessionCreated'))
            store.createIndex('sessionCreated', ['sessionId', 'createdAt']);
        }
      },
      blocked() {
        console.warn('NeuNova: close other tabs to complete the database migration.');
      },
      blocking: () => {
        void this.connection?.then((db) => {
          db.close();
          this.connection = undefined;
        });
      },
    }));
  }
  async get<K extends TableName>(table: K, id: string): Promise<Entity<K> | undefined> {
    return (await this.db()).get(table, id);
  }
  async list<K extends TableName>(table: K, sessionId?: string): Promise<Entity<K>[]> {
    const db = await this.db();
    return sessionId ? db.getAllFromIndex(table, 'sessionId', sessionId) : db.getAll(table);
  }
  async commit(operations: Operation[]) {
    if (!operations.length) return;
    const db = await this.db();
    const tx = db.transaction([...new Set(operations.map((op) => op.table))], 'readwrite');
    try {
      await Promise.all(
        operations.map((op) =>
          op.type === 'put' ? tx.objectStore(op.table).put(op.value) : tx.objectStore(op.table).delete(op.id),
        ),
      );
      await tx.done;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* already aborted */
      }
      throw error;
    }
  }
  async close() {
    if (this.connection) (await this.connection).close();
    this.connection = undefined;
  }
}
