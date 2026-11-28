"use client";

/**
 * The cuber's drill solves and targets, held at module level so switching tabs, or between 3x3
 * and OH, never drops what's on screen.
 *
 * Local-first, like the Smart tab's store:
 * - What's shown is the last server list (also cached in IndexedDB, so history is there offline),
 *   with every still-queued change applied on top.
 * - Every change — a new solve, a penalty, details, a session edit, a delete — is applied here at
 *   once, then queued in the outbox and flushed. Nothing waits on the network.
 */

import { useSyncExternalStore } from "react";
import { listDrillSolves } from "@/lib/client/drillSolves";
import { saveTrainerProgress } from "@/lib/client/actions";
import { requireUser } from "@/lib/supabase/auth";
import { enqueueDrillChange, getQueuedDrillChanges, type DrillChange } from "@/lib/offline/drillSolveQueue";
import { cacheEntity, getCachedEntity } from "@/lib/offline/entities";
import { onSyncSettled, syncNow } from "@/lib/offline/syncStore";
import {
  DEFAULT_DRILL_TARGETS,
  DRILL_TRAINER_KEY,
  byTime,
  localDate,
  normalizeDrillTargets,
  type DrillDetails,
  type DrillEvent,
  type DrillId,
  type DrillSolve,
  type DrillTargets,
} from "./drills";

/** The cuber's targets, stored in `trainer_progress` beside the CLL trainer's record. */
async function loadDrillTargets(cuberId: string): Promise<DrillTargets> {
  const { db } = await requireUser();
  const { data, error } = await db
    .from("trainer_progress")
    .select("progress")
    .eq("cuber_id", cuberId)
    .eq("trainer_key", DRILL_TRAINER_KEY)
    .maybeSingle();
  if (error) throw error;
  return normalizeDrillTargets((data as { progress?: unknown } | null)?.progress);
}

const saveDrillTargets = (cuberId: string, targets: DrillTargets) =>
  saveTrainerProgress(cuberId, DRILL_TRAINER_KEY, targets);

export interface DrillStoreState {
  cuberId: string | null;
  solves: DrillSolve[];
  /** Ids of solves with a change still waiting to sync. */
  pending: ReadonlySet<string>;
  targets: DrillTargets;
  loading: boolean;
  /** Set when the server couldn't be read; the trainer still works from the cache and queue. */
  error: string | null;
  /** Set when targets couldn't be saved. */
  targetError: string | null;
}

const EMPTY: DrillStoreState = {
  cuberId: null,
  solves: [],
  pending: new Set(),
  targets: DEFAULT_DRILL_TARGETS,
  loading: false,
  error: null,
  targetError: null,
};

let state = EMPTY;
const listeners = new Set<() => void>();
const set = (next: Partial<DrillStoreState>) => {
  state = { ...state, ...next };
  for (const listener of [...listeners]) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useDrillStore(): DrillStoreState {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

const CACHE_TYPE = "drillSolves";
const scope = (cuberId: string) => `cuber:${cuberId}`;

type Cached = { solves: DrillSolve[]; targets: DrillTargets };

/** Apply queued changes on top of a list, as they'll be once they sync. */
function withQueued(base: readonly DrillSolve[], changes: readonly DrillChange[], cuberId: string) {
  const byId = new Map(base.map((s) => [s.id, s]));
  const pending = new Set<string>();
  for (const change of changes) {
    if (change.kind === "upsert") {
      if (change.solve.cuberId !== cuberId) continue;
      byId.set(change.solve.id, change.solve);
      pending.add(change.solve.id);
    } else if (change.cuberId === cuberId) {
      byId.delete(change.id);
    }
  }
  return { solves: [...byId.values()].sort(byTime), pending };
}

const queuedChanges = () =>
  getQueuedDrillChanges()
    .then((rows) => rows.map((r) => r.change))
    .catch(() => [] as DrillChange[]);

let loadedFor: string | null = null;

/** Load a cuber's drills: cache first, then the server, with queued changes on top of both. */
export async function loadDrills(cuberId: string): Promise<void> {
  if (loadedFor === cuberId) return;
  loadedFor = cuberId;
  set({ ...EMPTY, cuberId, loading: true });

  const cached = await getCachedEntity<Cached>(scope(cuberId), CACHE_TYPE, "all").catch(() => null);
  if (cached?.value && loadedFor === cuberId) {
    const { solves, pending } = withQueued(cached.value.solves, await queuedChanges(), cuberId);
    set({ solves, pending, targets: normalizeDrillTargets(cached.value.targets) });
  }

  try {
    const [server, targets] = await Promise.all([listDrillSolves(cuberId), loadDrillTargets(cuberId)]);
    if (loadedFor !== cuberId) return;
    const { solves, pending } = withQueued(server, await queuedChanges(), cuberId);
    set({ solves, pending, targets, loading: false, error: null });
    void cacheEntity<Cached>({ scope: scope(cuberId), entityType: CACHE_TYPE, entityId: "all", value: { solves: server, targets } });
  } catch (cause) {
    if (loadedFor !== cuberId) return;
    const { solves, pending } = withQueued(cached?.value?.solves ?? [], await queuedChanges(), cuberId);
    set({
      solves,
      pending,
      loading: false,
      error: cause instanceof Error ? cause.message : "Couldn't load earlier drills",
    });
  }
}

/** After a flush, mark whatever left the queue as saved. */
async function refreshPending() {
  const cuberId = state.cuberId;
  if (!cuberId) return;
  const changes = await queuedChanges();
  set({ pending: withQueued([], changes, cuberId).pending });
}

// Every flush — including the automatic one when the connection comes back — clears the marks
// of whatever it sent.
if (typeof window !== "undefined") onSyncSettled(() => void refreshPending());

async function queue(change: DrillChange) {
  await enqueueDrillChange(change);
  void syncNow();
}

const now = () => new Date().toISOString();

/** Record a freshly timed solve and show it straight away. */
export function addDrillSolve(input: {
  eventId: DrillEvent;
  drill: DrillId;
  timeCs: number;
  details: DrillDetails;
}): DrillSolve | null {
  const cuberId = state.cuberId;
  if (!cuberId) return null;
  const at = now();
  const solve: DrillSolve = {
    id: crypto.randomUUID(),
    cuberId,
    penalty: "none",
    sessionDate: localDate(),
    solvedAt: at,
    updatedAt: at,
    ...input,
  };
  const pending = new Set(state.pending).add(solve.id);
  set({ solves: [...state.solves, solve], pending });
  void queue({ kind: "upsert", solve });
  return solve;
}

export function deleteDrillSolve(id: string): void {
  const current = state.solves.find((s) => s.id === id);
  if (!current) return;
  const pending = new Set(state.pending);
  pending.delete(id);
  set({ solves: state.solves.filter((s) => s.id !== id), pending });
  void queue({ kind: "delete", cuberId: current.cuberId, id });
}

let targetTimer: ReturnType<typeof setTimeout> | null = null;

/** Set one target (in centiseconds, or `null` to clear it); saved after a short pause. */
export function setDrillTarget(eventId: DrillEvent, drill: DrillId, value: number | null): void {
  const cuberId = state.cuberId;
  if (!cuberId) return;
  const targets: DrillTargets = { ...state.targets, [eventId]: { ...state.targets[eventId], [drill]: value } };
  set({ targets });
  if (targetTimer) clearTimeout(targetTimer);
  targetTimer = setTimeout(async () => {
    targetTimer = null;
    const { error } = await saveDrillTargets(cuberId, state.targets);
    set({ targetError: error });
    void cacheEntity<Cached>({
      scope: scope(cuberId),
      entityType: CACHE_TYPE,
      entityId: "all",
      value: { solves: state.solves.filter((s) => !state.pending.has(s.id)), targets: state.targets },
    });
  }, 500);
}
