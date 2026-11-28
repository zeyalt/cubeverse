import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PendingMutation } from "./model";
import type { DrillSolve } from "@/lib/trainer/drills";
import type { DrillChange } from "./drillSolveQueue";

/**
 * The outbox is replaced with an array (it is IndexedDB, and this suite runs in node). What's
 * guarded here is the drill change crossing the queue intact, the newest edit of a solve winning,
 * and a server rejection never being mistaken for success.
 */

const rows: PendingMutation<DrillChange>[] = [];
let clock = 0;

vi.mock("./outbox", () => ({
  enqueueMutation: vi.fn(async (input) => {
    const row = {
      ...input,
      id: `row-${++clock}`,
      createdAt: `2026-11-28T00:00:${String(clock).padStart(2, "0")}.000Z`,
      status: "pending",
      attempts: 0,
      nextAttemptAt: 0,
    };
    rows.push(row);
    return row;
  }),
  listMutations: vi.fn(async ({ entityType }: { entityType?: string }) =>
    rows.filter((r) => !entityType || r.entityType === entityType)
  ),
  claimMutation: vi.fn(async (id: string) => rows.find((r) => r.id === id) ?? null),
  removeMutation: vi.fn(async (id: string) => {
    const i = rows.findIndex((r) => r.id === id);
    if (i >= 0) rows.splice(i, 1);
  }),
  markMutationFailed: vi.fn(async () => {}),
}));

type Result = { error: string | null };
const upsertDrillSolve = vi.fn<(solve: DrillSolve) => Promise<Result>>(async () => ({ error: null }));
const deleteDrillSolve = vi.fn<(cuberId: string, id: string) => Promise<Result>>(async () => ({ error: null }));
vi.mock("@/lib/client/drillSolves", () => ({
  upsertDrillSolve: (s: DrillSolve) => upsertDrillSolve(s),
  deleteDrillSolve: (c: string, id: string) => deleteDrillSolve(c, id),
}));
vi.mock("@/lib/client/smartSolves", () => ({ recordSmartSolve: vi.fn() }));
vi.mock("@/lib/client/actions", () => ({ recordSolve: vi.fn() }));

const { DRILL_SOLVE_ENTITY, enqueueDrillChange, getQueuedDrillChanges } = await import("./drillSolveQueue");
const { syncQueuedDrillChanges } = await import("./sync");

/** Every field a drill solve carries, with a distinguishable value for each. */
const SOLVE: DrillSolve = {
  id: "22222222-2222-2222-2222-222222222222",
  cuberId: "cuber-1",
  eventId: "333oh",
  drill: "pll",
  timeCs: 6_512,
  penalty: "plus2",
  details: { mistake: true, pllOrder: ["T", "Y", "Aa"] },
  sessionDate: "2026-11-28",
  solvedAt: "2026-11-28T10:00:00.000Z",
  updatedAt: "2026-11-28T10:00:00.000Z",
};

beforeEach(() => {
  rows.length = 0;
  upsertDrillSolve.mockClear();
  upsertDrillSolve.mockResolvedValue({ error: null });
  deleteDrillSolve.mockClear();
  vi.stubGlobal("navigator", { onLine: true });
});

describe("drill-solve offline queue", () => {
  it("has its own entity type, so a drill time can never flush as a practice solve", () => {
    expect(DRILL_SOLVE_ENTITY).toBe("drillSolve");
  });

  it("hands the server exactly the solve that was queued, key for key", async () => {
    await enqueueDrillChange({ kind: "upsert", solve: SOLVE });
    const result = await syncQueuedDrillChanges();
    expect(result.synced).toBe(1);
    const sent = upsertDrillSolve.mock.calls[0][0];
    expect(sent).toEqual(SOLVE);
    expect(Object.keys(sent).sort()).toEqual(Object.keys(SOLVE).sort());
    expect(await getQueuedDrillChanges()).toHaveLength(0);
  });

  it("sends only the newest version of a solve edited before it synced", async () => {
    await enqueueDrillChange({ kind: "upsert", solve: SOLVE });
    await enqueueDrillChange({ kind: "upsert", solve: { ...SOLVE, penalty: "dnf" } });
    expect(await getQueuedDrillChanges()).toHaveLength(1);
    await syncQueuedDrillChanges();
    expect(upsertDrillSolve).toHaveBeenCalledTimes(1);
    expect(upsertDrillSolve.mock.calls[0][0].penalty).toBe("dnf");
  });

  it("turns save-then-delete into just the delete", async () => {
    await enqueueDrillChange({ kind: "upsert", solve: SOLVE });
    await enqueueDrillChange({ kind: "delete", cuberId: SOLVE.cuberId, id: SOLVE.id });
    await syncQueuedDrillChanges();
    expect(upsertDrillSolve).not.toHaveBeenCalled();
    expect(deleteDrillSolve).toHaveBeenCalledWith(SOLVE.cuberId, SOLVE.id);
  });

  it("keeps a change queued when the server rejects it", async () => {
    upsertDrillSolve.mockResolvedValue({ error: "row-level security violation" });
    await enqueueDrillChange({ kind: "upsert", solve: SOLVE });
    const result = await syncQueuedDrillChanges();
    expect(result).toMatchObject({ synced: 0, failed: 1 });
    expect(await getQueuedDrillChanges()).toHaveLength(1);
  });

  it("does nothing while offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await enqueueDrillChange({ kind: "upsert", solve: SOLVE });
    expect(await syncQueuedDrillChanges()).toEqual({ synced: 0, failed: 0, errors: [] });
    expect(await getQueuedDrillChanges()).toHaveLength(1);
  });
});
