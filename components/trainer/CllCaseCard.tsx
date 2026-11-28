"use client";

import { Pencil, Star, StickyNote } from "lucide-react";
import { CllTopViewDiagram } from "./CllDiagrams";
import {
  PASS_HOLD_MS,
  SUBCASE_INFO,
  caseProgress,
  globalTarget,
  progressPercent,
  reverseAlgorithm,
  type CllCase,
  type CllTrainerProgress,
} from "@/lib/trainer/cll";

interface CllCaseCardProps {
  cubeCase: CllCase;
  progress: CllTrainerProgress;
  flashing: boolean;
  onPlus: () => void;
  onMinus: () => void;
  onToggleEasy: () => void;
  onTogglePassed: () => void;
  onEditNote: () => void;
}

export function CllCaseCard({
  cubeCase,
  progress,
  flashing,
  onPlus,
  onMinus,
  onToggleEasy,
  onTogglePassed,
  onEditNote,
}: CllCaseCardProps) {
  const entry = caseProgress(progress, cubeCase.id);
  const target = globalTarget(progress);
  const done = entry.count >= target;
  const subcaseInfo = cubeCase.subcase ? SUBCASE_INFO[cubeCase.family]?.[cubeCase.subcase] : undefined;

  return (
    <article
      data-case-id={cubeCase.id}
      className={`surface relative overflow-hidden p-3.5 ${done ? "border-[#009B48]/50" : ""} ${
        entry.passed ? "border-[#009B48]" : ""
      } ${entry.easy && !entry.passed ? "border-[#FFD500]/50" : ""} ${flashing ? "cll-card-flash" : ""}`}
    >
      <PassHoldButton passed={entry.passed} caseId={cubeCase.id} onToggle={onTogglePassed} />

      <div className="mb-3 flex items-center justify-between gap-2 pr-11">
        <h3 className="font-display text-lg font-extrabold text-token">{cubeCase.id}</h3>
        <button
          type="button"
          onClick={onToggleEasy}
          aria-pressed={entry.easy}
          className={`inline-flex min-h-10 items-center gap-1 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wide [touch-action:manipulation] ${
            entry.easy
              ? "border-[#FFD500] bg-[#FFD500] text-[#1A1208]"
              : "border-token text-token-muted"
          }`}
        >
          <Star className={`size-3 ${entry.easy ? "fill-current" : ""}`} />
          Easy
        </button>
      </div>

      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-[9rem_minmax(0,1fr)] gap-3">
        {/* Sune / Antisune: the O / S check letters sit on the stickers they refer to. */}
        <CllTopViewDiagram
          cubeCase={cubeCase}
          info={subcaseInfo?.oppositeCorners.length ? subcaseInfo : undefined}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <AlgBlock className="flex-1" label="Set up" algorithm={reverseAlgorithm(cubeCase.solve)} />
          <AlgBlock className="flex-1" label="Solve it" algorithm={cubeCase.solve}>
            <button
              type="button"
              onClick={onEditNote}
              aria-label={entry.note ? `Edit note for ${cubeCase.id}: ${entry.note}` : `Add a note for ${cubeCase.id}`}
              className={`mt-2 flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs font-semibold [touch-action:manipulation] ${
                entry.note ? "border-token bg-surface text-token" : "border-dashed border-token-strong text-token"
              }`}
            >
              <StickyNote className="size-3.5 shrink-0 text-token-muted" />
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-snug">{entry.note || "Add note"}</span>
              {entry.note && <Pencil className="size-3.5 shrink-0 text-token-muted" />}
            </button>
          </AlgBlock>
        </div>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-strong">
        <div
          className="h-full rounded-full bg-[#FFD500] transition-[width] duration-200"
          style={{ width: `${progressPercent(entry.count, target)}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-token-muted">
          {entry.count} / {target} reps
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onMinus}
            aria-label={`Subtract one practice rep for ${cubeCase.id}`}
            className="btn-neutral min-h-10 min-w-10 px-0 text-lg [touch-action:manipulation]"
          >
            −
          </button>
          <button
            type="button"
            onClick={onPlus}
            aria-label={`Add one practice rep for ${cubeCase.id}`}
            className="btn-accent min-h-10 min-w-10 px-0 text-lg [touch-action:manipulation]"
          >
            +
          </button>
        </div>
      </div>
    </article>
  );
}

function AlgBlock({
  label,
  algorithm,
  className,
  children,
}: {
  label: string;
  algorithm: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col justify-center rounded-lg bg-surface-strong px-2.5 py-2 ${className ?? ""}`}>
      <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-token-muted">{label}</span>
      <code className="block font-mono text-[13px] font-semibold leading-snug text-token">{algorithm}</code>
      {children}
    </div>
  );
}

function PassHoldButton({
  passed,
  caseId,
  onToggle,
}: {
  passed: boolean;
  caseId: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-pass-hold={caseId}
      title="Press and hold for 2 seconds to toggle pass"
      aria-label={`${caseId} passed. Press and hold to change`}
      aria-pressed={passed}
      // Hold-to-toggle guards against accidental taps, which a keyboard press can't be — so Enter
      // and Space toggle at once. Without this the button couldn't be operated from a keyboard.
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onToggle();
        }
      }}
      onPointerDown={(event) => {
        const button = event.currentTarget;
        button.classList.add("holding");
        const timer = window.setTimeout(() => {
          button.classList.remove("holding");
          onToggle();
        }, PASS_HOLD_MS);
        const cancel = () => {
          window.clearTimeout(timer);
          button.classList.remove("holding");
          button.removeEventListener("pointerup", cancel);
          button.removeEventListener("pointerleave", cancel);
          button.removeEventListener("pointercancel", cancel);
        };
        button.addEventListener("pointerup", cancel);
        button.addEventListener("pointerleave", cancel);
        button.addEventListener("pointercancel", cancel);
      }}
      className={`cll-pass-toggle absolute top-2.5 right-2.5 z-[2] grid size-10 place-items-center overflow-hidden rounded-full border-2 [touch-action:none] select-none ${
        passed
          ? "border-[#009B48] bg-[#009B48] text-white"
          : "border-token bg-surface text-token-muted"
      }`}
    >
      <span className="relative z-[1] text-sm font-black" aria-hidden>
        ✓
      </span>
    </button>
  );
}
