"use client";

import { Fragment, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { DNF, formatCs } from "@/lib/cubing";
import { deleteDrillSolve } from "@/lib/trainer/drillStore";
import { useTheme } from "@/lib/useTheme";
import {
  DRILLS,
  DRILL_BY_ID,
  DRILL_EVENTS,
  bestOf,
  dayLabel,
  drillCard,
  drillCsv,
  effective,
  sd,
  sessionAverage,
  sessionsFor,
  type DrillEvent,
  type DrillId,
  type DrillSession,
  type DrillSolve,
} from "@/lib/trainer/drills";
import { drillMark } from "./DrillProgress";
import { DrillSticker } from "./DrillSticker";

const show = (cs: number | null) => (cs === null || cs === DNF ? "–" : formatCs(cs));

export function DrillHistory({
  solves,
  eventId,
  drill,
  onOpenDrill,
}: {
  solves: readonly DrillSolve[];
  eventId: DrillEvent;
  drill: DrillId;
  onOpenDrill: (drill: DrillId) => void;
}) {
  const eventLabel = DRILL_EVENTS.find((e) => e.value === eventId)!.label;
  return (
    <>
      <section className="mt-10" aria-labelledby="drill-cards-title">
        <h2 id="drill-cards-title" className="font-display text-xl font-extrabold text-token">
          All {eventLabel} drills at a glance
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {DRILLS.map((d) => (
            <Card
              key={d.id}
              solves={solves}
              eventId={eventId}
              drill={d.id}
              onOpen={() => {
                onOpenDrill(d.id);
                // The app scrolls an inner container, not the window, so scroll the element itself.
                document.getElementById("drill-trainer-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
          ))}
        </div>
      </section>
      <Sessions solves={solves} eventId={eventId} drill={drill} eventLabel={eventLabel} />
    </>
  );
}

function Card({
  solves,
  eventId,
  drill,
  onOpen,
}: {
  solves: readonly DrillSolve[];
  eventId: DrillEvent;
  drill: DrillId;
  onOpen: () => void;
}) {
  const { theme } = useTheme();
  const card = drillCard(solves, eventId, drill);
  const lo = Math.min(...card.trend);
  const hi = Math.max(...card.trend);
  const points = card.trend
    .map((v, i) => `${card.trend.length > 1 ? (i / (card.trend.length - 1)) * 100 : 50},${hi === lo ? 16 : 2 + ((v - lo) / (hi - lo)) * 28}`)
    .join(" ");
  return (
    <button
      type="button"
      onClick={onOpen}
      className="surface surface-hover flex min-w-0 cursor-pointer flex-col gap-1 p-3 text-left [touch-action:manipulation]"
    >
      <span className="flex items-center gap-2 text-sm font-bold text-token">
        <DrillSticker drill={drill} className="size-3.5 shrink-0" />
        {DRILL_BY_ID[drill].name}
      </span>
      <span className="font-mono-time text-2xl font-extrabold tabular-nums text-token">{show(card.latest)}</span>
      <span className="text-xs text-token-muted">
        {card.latest === null ? (
          "No sessions yet"
        ) : (
          <>
            {card.change !== null && (
              <>
                <span style={{ color: `var(--kid-${card.change <= 0 ? "better" : "worse"})` }}>
                  {card.change <= 0 ? "−" : "+"}
                  {formatCs(Math.abs(card.change))}s
                </span>{" "}
                since first ·{" "}
              </>
            )}
            PB {show(card.pb)}
          </>
        )}
      </span>
      {card.trend.length > 1 && (
        <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden className="mt-1 h-8 w-full">
          <polyline
            points={points}
            fill="none"
            stroke={drillMark(theme, drill)}
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
    </button>
  );
}

/* ---------- saved sessions ---------- */

function Sessions({
  solves,
  eventId,
  drill,
  eventLabel,
}: {
  solves: readonly DrillSolve[];
  eventId: DrillEvent;
  drill: DrillId;
  eventLabel: string;
}) {
  const sessions = useMemo(() => sessionsFor(solves, eventId, drill).reverse(), [solves, eventId, drill]);
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function copyCsv() {
    try {
      await navigator.clipboard.writeText(drillCsv(solves));
      setMessage("CSV copied.");
    } catch {
      setMessage("Copy was blocked by the browser.");
    }
  }

  return (
    <section className="mt-10" aria-labelledby="drill-sessions-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="drill-sessions-title" className="font-display text-xl font-extrabold text-token">
          Saved {eventLabel} {DRILL_BY_ID[drill].name} sessions
        </h2>
        <button type="button" onClick={copyCsv} className="btn-neutral min-h-11 px-4 text-sm [touch-action:manipulation]">
          Copy all as CSV
        </button>
      </div>
      {message && (
        <p className="mt-1 text-xs text-token-muted" role="status">
          {message}
        </p>
      )}

      {sessions.length === 0 ? (
        <p className="mt-3 text-sm text-token-muted">No saved sessions for this drill yet.</p>
      ) : (
        <div
          className="mt-3 overflow-x-auto rounded-xl border border-token focus-visible:outline-2"
          tabIndex={0}
          role="region"
          aria-label="Saved sessions"
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-token text-left text-xs text-token-muted">
                <th className="px-3 py-2 font-semibold">Date</th>
                <th className="px-2 py-2 text-right font-semibold">Solves</th>
                <th className="px-2 py-2 text-right font-semibold">Average</th>
                <th className="px-2 py-2 text-right font-semibold">Best</th>
                <th className="px-2 py-2 text-right font-semibold">SD</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const finite = s.solves.map(effective).filter((t) => t !== DNF);
                const isOpen = open === s.key;
                return (
                  <Fragment key={s.key}>
                    <tr className="border-b border-token text-token">
                      <td className="px-1 py-1 whitespace-nowrap">
                        {/* The date opens the editor: on a phone the table scrolls sideways, and a
                            button at the far right end scrolled the dates out of view when tapped. */}
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpen(isOpen ? null : s.key)}
                          className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-lg px-2 font-semibold text-token underline decoration-dotted underline-offset-4 hover:bg-surface-strong"
                        >
                          {dayLabel(s.date)}
                          <ChevronDown className={`size-3.5 text-token-muted transition-transform ${isOpen ? "rotate-180" : ""}`} />
                        </button>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{s.solves.length}</td>
                      <td className="px-2 py-2 text-right font-mono-time tabular-nums">{show(sessionAverage(s))}</td>
                      <td className="px-2 py-2 text-right font-mono-time tabular-nums">{show(bestOf(finite))}</td>
                      <td className="px-2 py-2 text-right font-mono-time tabular-nums">
                        {(() => {
                          const v = sd(finite);
                          return v === null ? "–" : formatCs(Math.round(v));
                        })()}
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {/* Below the table, not inside it: in a sideways-scrolling table the editor was as wide as the
          table and scrolled half off a phone screen. */}
      {(() => {
        const editing = sessions.find((s) => s.key === open);
        return editing ? (
          <div className="mt-3">
            <h3 className="mb-2 text-base font-bold text-token">{dayLabel(editing.date)}</h3>
            <SessionTimes
              key={editing.key}
              session={editing}
              confirmingDelete={confirmDelete === editing.key}
              onDeleteSession={() => {
                if (confirmDelete !== editing.key) return setConfirmDelete(editing.key);
                editing.solves.forEach((v) => deleteDrillSolve(v.id));
                setConfirmDelete(null);
                setOpen(null);
              }}
            />
          </div>
        ) : null;
      })()}
      <p className="mt-3 text-xs text-token-muted">
        Times are in seconds. A session&apos;s average drops the best and worst 5% (at least one each) once there are 5
        or more solves, like WCA averages.
      </p>
    </section>
  );
}

/** One day's times as a list, each deletable, with the whole session deletable at the end. */
function SessionTimes({
  session,
  confirmingDelete,
  onDeleteSession,
}: {
  session: DrillSession;
  confirmingDelete: boolean;
  onDeleteSession: () => void;
}) {
  return (
    <div className="rounded-xl bg-surface-strong p-2">
      <ol className="divide-y divide-[var(--kid-border-c)]">
        {session.solves.map((solve, i) => (
          <li key={solve.id} className="flex items-center gap-3 px-2">
            <span className="w-7 text-right text-xs tabular-nums text-token-muted">{i + 1}</span>
            <span className="flex-1 font-mono-time tabular-nums text-token">
              {formatCs(effective(solve))}
              {solve.penalty === "plus2" ? "+" : ""}
            </span>
            <button
              type="button"
              onClick={() => deleteDrillSolve(solve.id)}
              aria-label={`Delete solve ${i + 1}, ${formatCs(effective(solve))}`}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-2 text-sm font-semibold text-token-muted hover:text-token [touch-action:manipulation]"
            >
              <Trash2 className="size-4" />
              Delete
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={onDeleteSession}
          className="btn-neutral min-h-11 px-4 text-sm"
          style={confirmingDelete ? { color: "var(--kid-worse)", borderColor: "var(--kid-worse)" } : undefined}
        >
          {confirmingDelete ? "Tap again to delete the whole day" : "Delete this day"}
        </button>
      </div>
    </div>
  );
}
