/**
 * Supabase access for Trainer drill solves (3x3 / OH: cross, F2L, …).
 *
 * Its own module and its own table, like `smartSolves.ts`: nothing here calls
 * `record_practice_solve`, so a drill time can't set a PB, earn a badge or appear in Analytics.
 *
 * Every row is addressed by `(cuber_id, idempotency_key)`, never by the server's `id`. The key is
 * minted on the device when the solve is timed, so a solve can be edited or deleted while it is
 * still waiting in the offline queue, and the queue never needs to learn a server id.
 */

import { requireUser } from "@/lib/supabase/auth";
// Types only: this module is on the first-paint path (the sync loop imports it), and the drill
// logic itself belongs in the Trainer's lazy chunk.
import type { DrillDetails, DrillEvent, DrillId, DrillSolve } from "@/lib/trainer/drills";

const DRILL_IDS: readonly string[] = ["cross", "f2l", "xf2l", "pll", "ll"];
const isDrillId = (value: string): value is DrillId => DRILL_IDS.includes(value);
const isDrillEvent = (value: string): value is DrillEvent => value === "333" || value === "333oh";

type Row = {
  idempotency_key: string;
  cuber_id: string;
  event_id: string;
  drill: string;
  time_cs: number;
  penalty: string;
  details: DrillDetails | null;
  session_date: string;
  solved_at: string;
  updated_at: string;
};

const SELECT =
  "idempotency_key, cuber_id, event_id, drill, time_cs, penalty, details, session_date, solved_at, updated_at";

const fromRow = (row: Row): DrillSolve | null =>
  isDrillEvent(row.event_id) && isDrillId(row.drill)
    ? {
        id: row.idempotency_key,
        cuberId: row.cuber_id,
        eventId: row.event_id,
        drill: row.drill,
        timeCs: row.time_cs,
        penalty: row.penalty === "dnf" ? "dnf" : row.penalty === "plus2" ? "plus2" : "none",
        details: row.details ?? {},
        sessionDate: row.session_date,
        solvedAt: row.solved_at,
        updatedAt: row.updated_at,
      }
    : null;

/**
 * Write one solve, creating or replacing it.
 *
 * Resolves with `{ error }` rather than throwing, like `recordSmartSolve`: the offline queue needs
 * the server's message to decide whether to retry, and thrown errors are redacted in production.
 */
export async function upsertDrillSolve(solve: DrillSolve): Promise<{ error: string | null }> {
  try {
    const { db, ownerId } = await requireUser();
    const { error } = await db.from("drill_solves").upsert(
      {
        owner_id: ownerId,
        cuber_id: solve.cuberId,
        event_id: solve.eventId,
        drill: solve.drill,
        time_cs: solve.timeCs,
        penalty: solve.penalty,
        details: solve.details,
        session_date: solve.sessionDate,
        idempotency_key: solve.id,
        solved_at: solve.solvedAt,
        updated_at: solve.updatedAt,
      },
      { onConflict: "cuber_id,idempotency_key", ignoreDuplicates: false }
    );
    if (error) throw error;
    return { error: null };
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : "Save failed" };
  }
}

/** Delete one solve. Deleting one that never reached the server is a harmless no-op. */
export async function deleteDrillSolve(cuberId: string, id: string): Promise<{ error: string | null }> {
  try {
    const { db, ownerId } = await requireUser();
    const { error } = await db
      .from("drill_solves")
      .delete()
      .eq("owner_id", ownerId)
      .eq("cuber_id", cuberId)
      .eq("idempotency_key", id);
    if (error) throw error;
    return { error: null };
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : "Delete failed" };
  }
}

/** Every drill solve for this cuber, both puzzles. A few thousand rows at most; read in pages. */
export async function listDrillSolves(cuberId: string): Promise<DrillSolve[]> {
  const { db } = await requireUser();
  const PAGE = 1000;
  const out: DrillSolve[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("drill_solves")
      .select(SELECT)
      .eq("cuber_id", cuberId)
      .order("solved_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as Row[];
    for (const row of rows) {
      const solve = fromRow(row);
      if (solve) out.push(solve);
    }
    if (rows.length < PAGE) return out;
  }
}
