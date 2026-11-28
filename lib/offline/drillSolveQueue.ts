/**
 * Offline queue for Trainer drill solves, on the shared IndexedDB outbox under its own entity type.
 *
 * Every change goes through here, not just new solves: an edit is a whole-solve upsert and a delete
 * is a delete, both keyed by the solve's idempotency key. So the Trainer works the same offline as
 * online — timing, penalties, details, session edits and deletes all wait here until there's a
 * connection.
 *
 * Like `smartSolveQueue.ts`, the solve travels as one opaque object, never copied field by field, so
 * a field added to `DrillSolve` can't be silently dropped on sync. `drillSolveQueue.test.ts` checks
 * the round trip key for key.
 *
 * Ordering: when a solve is changed again before the queue flushes, its older queued change is
 * removed, so only the newest version is ever sent.
 */

import {
  claimMutation,
  enqueueMutation,
  listMutations,
  markMutationFailed,
  removeMutation,
} from "./outbox";
import type { DrillSolve } from "@/lib/trainer/drills";

export const DRILL_SOLVE_ENTITY = "drillSolve";

export type DrillChange =
  | { kind: "upsert"; solve: DrillSolve }
  | { kind: "delete"; cuberId: string; id: string };

export interface QueuedDrillChange {
  /** Outbox row id, not the solve's id. */
  id: string;
  change: DrillChange;
  status?: string;
}

const solveId = (change: DrillChange) => (change.kind === "upsert" ? change.solve.id : change.id);
const cuberOf = (change: DrillChange) => (change.kind === "upsert" ? change.solve.cuberId : change.cuberId);

export async function getQueuedDrillChanges(options: { dueOnly?: boolean } = {}): Promise<QueuedDrillChange[]> {
  const rows = await listMutations<DrillChange>({ entityType: DRILL_SOLVE_ENTITY, dueOnly: options.dueOnly });
  return rows
    .map((row) => ({ id: row.id, change: row.payload, status: row.status, createdAt: row.createdAt }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(({ id, change, status }) => ({ id, change, status }));
}

/** Queue a change, replacing any not-yet-sent change to the same solve. */
export async function enqueueDrillChange(change: DrillChange): Promise<void> {
  const target = solveId(change);
  const older = await getQueuedDrillChanges();
  for (const queued of older) {
    // An in-flight one is mid-send; let it finish. This newer change is queued after it.
    if (solveId(queued.change) === target && queued.status !== "in-flight") await removeMutation(queued.id);
  }
  await enqueueMutation<DrillChange>({
    scope: `cuber:${cuberOf(change)}`,
    entityType: DRILL_SOLVE_ENTITY,
    operation: change.kind === "upsert" ? "upsert" : "delete",
    entityId: target,
    // Passed through whole. See the note at the top of this file.
    payload: change,
    createdAt: new Date().toISOString(),
  });
}

export async function claimQueuedDrillChange(id: string): Promise<QueuedDrillChange | null> {
  const row = await claimMutation<DrillChange>(id);
  if (!row || row.entityType !== DRILL_SOLVE_ENTITY) return null;
  return { id: row.id, change: row.payload };
}

export const removeQueuedDrillChange = (id: string) => removeMutation(id);
export const markQueuedDrillChangeFailed = (id: string, error: unknown) => markMutationFailed(id, error);
