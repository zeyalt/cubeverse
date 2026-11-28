"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Shuffle, Trash2, X } from "lucide-react";
import { TimerDisplay, type TimerDisplayHandle } from "@/components/kid/TimerDisplay";
import { formatCs, parseToCs } from "@/lib/cubing";
import { useHoldTimer } from "@/lib/useHoldTimer";
import {
  addDrillSolve,
  deleteDrillSolve,
  loadDrills,
  setDrillTarget,
  useDrillStore,
} from "@/lib/trainer/drillStore";
import {
  DRILLS,
  DRILL_BY_ID,
  dayLabel,
  drillStats,
  effective,
  isDrillId,
  localDate,
  partsTarget,
  personalBest,
  shufflePll,
  type DrillDetails,
  type DrillEvent,
  type DrillId,
  type DrillSolve,
} from "@/lib/trainer/drills";
import { DrillProgress } from "./DrillProgress";
import { DrillHistory } from "./DrillHistory";
import { DrillSticker } from "./DrillSticker";

const DRILL_KEY = "cubeverse.trainer.drill";

function rememberedDrill(): DrillId {
  try {
    const saved = localStorage.getItem(DRILL_KEY);
    return isDrillId(saved) ? saved : "cross";
  } catch {
    return "cross";
  }
}

/** 3x3 / OH drills: pick a drill, time it, and watch it improve. */
export function DrillTrainer({ cuberId, eventId }: { cuberId: string; eventId: DrillEvent }) {
  const store = useDrillStore();
  const [drill, setDrillState] = useState<DrillId>(rememberedDrill);
  const [pllOrder, setPllOrder] = useState<string[]>(() => shufflePll());
  const [celebration, setCelebration] = useState<{ id: number; text: string } | null>(null);
  const display = useRef<TimerDisplayHandle>(null);

  useEffect(() => {
    void loadDrills(cuberId);
  }, [cuberId]);

  const def = DRILL_BY_ID[drill];
  const today = localDate();
  const drillSolves = useMemo(
    () => store.solves.filter((s) => s.eventId === eventId && s.drill === drill),
    [store.solves, eventId, drill]
  );
  const todays = useMemo(() => drillSolves.filter((s) => s.sessionDate === today), [drillSolves, today]);
  const last = todays.at(-1) ?? null;
  const target = store.targets[eventId][drill];

  function record(cs: number) {
    const previousBest = personalBest(drillSolves);
    const details: DrillDetails = drill === "pll" ? { pllOrder } : {};
    addDrillSolve({ eventId, drill, timeCs: cs, details });
    if (previousBest !== null && cs < previousBest) setCelebration({ id: Date.now(), text: "New personal best!" });
    else if (target !== null && cs < target) setCelebration({ id: Date.now(), text: "Under target! Great solve" });
    if (drill === "pll") setPllOrder(shufflePll());
  }

  const timer = useHoldTimer({ display, onStop: record });
  const busy = timer.phase !== "idle";

  function chooseDrill(next: DrillId) {
    if (busy) return;
    setDrillState(next);
    setCelebration(null);
    try {
      localStorage.setItem(DRILL_KEY, next);
    } catch {
      // Not remembered in private mode; nothing else depends on it.
    }
  }

  return (
    <div className="px-3 pt-2 pb-6">
      <div id="drill-trainer-top" className="mb-2 flex scroll-mt-4 justify-end">
        <SyncNote pending={store.pending.size} error={store.error} loading={store.loading} />
      </div>

      <nav className="mb-4 grid grid-cols-5 gap-1" role="tablist" aria-label="Drill">
        {DRILLS.map((d) => {
          const active = d.id === drill;
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={busy && !active}
              onClick={() => chooseDrill(d.id)}
              className={`flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center text-[11px] font-bold leading-tight [touch-action:manipulation] sm:flex-row sm:gap-2 sm:text-sm ${
                active ? "border-token-strong bg-surface-strong text-token" : "border-transparent text-token-muted hover:text-token"
              }`}
              style={active ? { boxShadow: `inset 0 -3px 0 ${d.color}` } : undefined}
            >
              <DrillSticker drill={d.id} className="size-4 shrink-0" />
              <span>{d.name}</span>
            </button>
          );
        })}
      </nav>

      <section className="grid gap-4 md:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]" aria-label={`${def.name} timer`}>
        <div className="flex min-w-0 flex-col gap-3">
          {drill === "pll" && <PllOrder order={pllOrder} onShuffle={() => setPllOrder(shufflePll())} disabled={busy} />}

          <div
            role="button"
            tabIndex={0}
            aria-label="Timer: hold, then release to start. Tap anywhere to stop."
            onPointerDown={(e) => {
              if (e.button > 0) return;
              timer.press();
            }}
            onPointerUp={() => timer.release()}
            onPointerCancel={() => timer.cancel()}
            onContextMenu={(e) => e.preventDefault()}
            className="surface relative flex min-h-[15rem] cursor-pointer flex-col items-center justify-center overflow-hidden px-4 py-6 text-center md:min-h-[20rem] [touch-action:pan-y]"
            style={{
              background:
                timer.phase === "holding"
                  ? "color-mix(in srgb, #EF4444 14%, var(--kid-fill))"
                  : timer.phase === "ready"
                    ? "color-mix(in srgb, #22C55E 16%, var(--kid-fill))"
                    : `color-mix(in srgb, ${def.color} 12%, var(--kid-fill))`,
              borderColor: `color-mix(in srgb, ${def.color} 45%, transparent)`,
            }}
          >
            <div className="text-token" style={{ fontSize: "clamp(3.5rem, 14vw, 7rem)" }}>
              <TimerDisplay
                ref={display}
                inspection={false}
                phase={timer.phase === "idle" ? (last ? "stopped" : "idle") : timer.phase}
                inspSec={0}
                penalty={last?.penalty ?? "none"}
                finalCs={last?.timeCs ?? 0}
              />
            </div>
            <p className="mt-3 text-sm text-token-muted">
              {timer.phase === "running"
                ? "Tap anywhere or press any key to stop"
                : timer.phase === "holding"
                  ? "Keep holding…"
                  : timer.phase === "ready"
                    ? "Release to start"
                    : last
                      ? "Recorded. Hold for the next solve"
                      : "Hold here or hold space, release to start"}
            </p>
            {celebration && <Celebration key={celebration.id} text={celebration.text} />}
          </div>

          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-token-muted">{def.hint}</p>
            {last && !busy && (
              <button
                type="button"
                onClick={() => deleteDrillSolve(last.id)}
                className="btn-neutral inline-flex min-h-10 shrink-0 items-center gap-1.5 px-3 text-sm [touch-action:manipulation]"
              >
                <Trash2 className="size-4" />
                Delete last solve
              </button>
            )}
          </div>
          <TodayTimes solves={todays} />
        </div>

        <aside className="flex min-w-0 flex-col gap-3">
          <StatsPanel
            solves={drillSolves}
            target={target}
            parts={partsTarget(store.targets, eventId, drill)}
            onTarget={(cs) => setDrillTarget(eventId, drill, cs)}
            targetError={store.targetError}
          />
          <ManualEntry onAdd={record} />
        </aside>
      </section>

      <DrillProgress solves={store.solves} eventId={eventId} drill={drill} target={target} />
      <DrillHistory solves={store.solves} eventId={eventId} drill={drill} onOpenDrill={chooseDrill} />
    </div>
  );
}

function SyncNote({ pending, error, loading }: { pending: number; error: string | null; loading: boolean }) {
  const text = loading
    ? "Loading…"
    : pending > 0
      ? `${pending} solve${pending === 1 ? "" : "s"} waiting to sync`
      : error
        ? "Offline: showing the saved copy"
        : "All solves saved";
  return (
    <p className="text-xs font-semibold text-token-muted" role="status">
      {text}
    </p>
  );
}

function PllOrder({ order, onShuffle, disabled }: { order: string[]; onShuffle: () => void; disabled: boolean }) {
  return (
    <div className="surface p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-token-muted">This solve&apos;s order</span>
        <button
          type="button"
          onClick={onShuffle}
          disabled={disabled}
          className="btn-neutral inline-flex min-h-10 items-center gap-1.5 px-3 text-xs [touch-action:manipulation]"
        >
          <Shuffle className="size-3.5" />
          Shuffle again
        </button>
      </div>
      <ol className="grid grid-cols-7 gap-1 sm:grid-cols-[repeat(11,minmax(0,1fr))] xl:grid-cols-[repeat(21,minmax(0,1fr))]">
        {order.map((name, i) => (
          <li key={name} className="rounded-lg bg-surface-strong px-0.5 pt-1 pb-1.5 text-center leading-tight">
            <span className="block text-[9px] font-semibold text-token-muted">{i + 1}</span>
            <span className="block text-sm font-extrabold text-token">{name}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Celebration({ text }: { text: string }) {
  const colours = ["#FFFFFF", "#FFD500", "#FF5800", "#C41E3A", "#009B48", "#0051BA"];
  // Fixed per mount: the burst is decorative and replays only when a new one is keyed in.
  const [bits] = useState(() =>
    Array.from({ length: 36 }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const distance = 90 + Math.random() * 200;
      return {
        i,
        colour: colours[i % colours.length],
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance * 0.7 - 40,
        r: Math.random() * 720 - 360,
        delay: Math.random() * 0.12,
      };
    })
  );
  return (
    <div className="pointer-events-none absolute inset-0" aria-live="polite">
      <span className="drill-pop absolute top-4 left-1/2 rounded-full bg-white px-4 py-2 text-base font-extrabold whitespace-nowrap text-[#1A1208] shadow-md">
        {text}
      </span>
      {bits.map((b) => (
        <i
          key={b.i}
          className="drill-confetti absolute top-[55%] left-1/2 block size-2.5 rounded-[2px]"
          style={
            {
              background: b.colour,
              "--x": `${b.x}px`,
              "--y": `${b.y}px`,
              "--r": `${b.r}deg`,
              animationDelay: `${b.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Today's times, oldest first; each can be deleted, for the accidental tap that started the clock. */
function TodayTimes({ solves }: { solves: DrillSolve[] }) {
  if (!solves.length) return null;
  const times = solves.map(effective);
  const ok = times.filter((t) => t >= 0);
  const best = ok.length ? Math.min(...ok) : null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="text-token-muted">Today:</span>
      {solves.map((s, i) => (
        <span
          key={s.id}
          className={`inline-flex items-center rounded-lg bg-surface-strong pl-2.5 font-mono-time tabular-nums text-token ${
            times[i] === best ? "outline-2 outline-[var(--kid-accent)]" : ""
          }`}
        >
          {formatCs(times[i])}
          {s.penalty === "plus2" ? "+" : ""}
          <button
            type="button"
            onClick={() => deleteDrillSolve(s.id)}
            aria-label={`Delete ${formatCs(times[i])}`}
            className="grid size-9 cursor-pointer place-items-center text-token-muted hover:text-token [touch-action:manipulation]"
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
    </div>
  );
}

const show = (cs: number | null) => (cs === null ? "–" : formatCs(cs));

function StatsPanel({
  solves,
  target,
  parts,
  onTarget,
  targetError,
}: {
  solves: DrillSolve[];
  target: number | null;
  parts: number | null;
  onTarget: (cs: number | null) => void;
  targetError: string | null;
}) {
  const stats = drillStats(solves);
  const averageLabel =
    stats.averageDate === null || stats.averageDate === localDate() ? "Today avg" : `${dayLabel(stats.averageDate)} avg`;
  const tiles: [string, string][] = [
    ["Solves", stats.count ? String(stats.count) : "–"],
    ["Best", show(stats.best)],
    ["Ao5", show(stats.ao5)],
    ["Ao12", show(stats.ao12)],
    [averageLabel, show(stats.average)],
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map(([label, value]) => (
        <div key={label} className="surface min-h-16 px-3 py-2">
          <span className="block text-[11px] font-semibold text-token-muted">{label}</span>
          <b className="font-mono-time text-xl tabular-nums text-token">{value}</b>
        </div>
      ))}
      <TargetTile target={target} parts={parts} onTarget={onTarget} error={targetError} />
    </div>
  );
}

function TargetTile({
  target,
  parts,
  onTarget,
  error,
}: {
  target: number | null;
  parts: number | null;
  onTarget: (cs: number | null) => void;
  error: string | null;
}) {
  const [text, setText] = useState(target === null ? "" : (target / 100).toString());
  const [shown, setShown] = useState(target);
  // A new drill or puzzle brings a new target; follow it unless the user is mid-edit.
  if (shown !== target) {
    setShown(target);
    setText(target === null ? "" : (target / 100).toString());
  }
  return (
    <label className="surface min-h-16 px-3 py-2">
      <span className="block text-[11px] font-semibold text-token-muted">Target (s)</span>
      <input
        type="number"
        inputMode="decimal"
        step="0.1"
        min="0"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const seconds = parseFloat(e.target.value);
          const cs = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 100) : null;
          setShown(cs);
          onTarget(cs);
        }}
        aria-describedby={error ? "drill-target-error" : undefined}
        className="w-full rounded-md border border-token bg-surface px-1.5 py-0.5 font-mono-time text-lg font-bold tabular-nums text-token focus:border-token-strong focus:outline-none"
      />
      {parts !== null && <small className="mt-0.5 block text-[11px] text-token-muted">parts: {formatCs(parts)}s</small>}
      {error && (
        <small id="drill-target-error" className="mt-0.5 block text-[11px] text-[var(--kid-worse)]">
          Not saved yet
        </small>
      )}
    </label>
  );
}

function ManualEntry({ onAdd }: { onAdd: (cs: number) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        const cs = /^\d+([.,]\d+)?$|^\d+:\d{1,2}([.,]\d+)?$/.test(text.trim()) ? parseToCs(text.replace(",", ".")) : NaN;
        if (Number.isFinite(cs) && cs > 0 && cs < 60_000) {
          onAdd(cs);
          setText("");
          setError(null);
        } else {
          setError("Enter a time in seconds, like 1.84");
        }
      }}
    >
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          inputMode="decimal"
          placeholder="Add a time, e.g. 1.84"
          aria-label="Add a time in seconds"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-token bg-surface px-3 text-base text-token placeholder:text-token-muted focus:border-token-strong focus:outline-none"
        />
        <button type="submit" className="btn-neutral min-h-11 px-4 text-sm [touch-action:manipulation]">
          Add
        </button>
      </div>
      {error && <p className="text-xs text-[var(--kid-worse)]">{error}</p>}
    </form>
  );
}
