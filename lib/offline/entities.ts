import {
  ENTITY_STORE,
  openOfflineDb,
  requestResult,
  transactionDone,
} from "./db";
import { entityKey, type EntityCacheRecord } from "./model";

export interface CacheEntityInput<T> {
  scope: string;
  entityType: string;
  entityId: string;
  value: T;
  updatedAt?: string;
  serverUpdatedAt?: string;
  cursor?: string;
  etag?: string;
  expiresAt?: number;
}

export async function cacheEntity<T>(input: CacheEntityInput<T>): Promise<void> {
  const db = await openOfflineDb();
  const transaction = db.transaction(ENTITY_STORE, "readwrite");
  const done = transactionDone(transaction);
  const record: EntityCacheRecord<T> = {
    key: entityKey(input.scope, input.entityType, input.entityId),
    scope: input.scope,
    entityType: input.entityType,
    entityId: input.entityId,
    value: input.value,
    tombstone: false,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    serverUpdatedAt: input.serverUpdatedAt,
    cursor: input.cursor,
    etag: input.etag,
    expiresAt: input.expiresAt,
  };
  transaction.objectStore(ENTITY_STORE).put(record);
  await done;
}

export async function getCachedEntity<T>(
  scope: string,
  entityType: string,
  entityId: string,
  options: { includeTombstone?: boolean; now?: number } = {}
): Promise<EntityCacheRecord<T> | null> {
  const db = await openOfflineDb();
  const transaction = db.transaction(ENTITY_STORE, "readonly");
  const done = transactionDone(transaction);
  const record = (await requestResult(
    transaction.objectStore(ENTITY_STORE).get(entityKey(scope, entityType, entityId))
  )) as EntityCacheRecord<T> | undefined;
  await done;

  if (!record) return null;
  if (!options.includeTombstone && record.tombstone) return null;
  if (record.expiresAt !== undefined && record.expiresAt <= (options.now ?? Date.now())) {
    return null;
  }
  return record;
}
