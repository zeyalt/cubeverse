"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Segmented } from "@/components/smartcube/Segmented";
import { CllTrainer } from "@/components/trainer/CllTrainer";
import { TabLoading } from "./lazyTabs";
import type { TrainerTabData } from "@/lib/kid/tabData";

// The 3x3 / OH drills carry a chart library; someone who only drills 2x2 CLL never downloads it.
const DrillTrainer = dynamic(
  () => import("@/components/trainer/drills/DrillTrainer").then((m) => m.DrillTrainer),
  { loading: TabLoading }
);

type Puzzle = "222" | "333" | "333oh";

const PUZZLES: { value: Puzzle; label: string }[] = [
  { value: "222", label: "2x2" },
  { value: "333", label: "3x3" },
  { value: "333oh", label: "3x3 OH" },
];

const PUZZLE_KEY = "cubeverse.trainer.puzzle";

function rememberedPuzzle(): Puzzle {
  try {
    const saved = localStorage.getItem(PUZZLE_KEY);
    return saved === "333" || saved === "333oh" ? saved : "222";
  } catch {
    return "222";
  }
}

/** The Trainer tab: a puzzle switch, then 2x2 CLL or the 3x3 / OH drills. */
export function KidTrainerTab({ data }: { data: TrainerTabData }) {
  const [puzzle, setPuzzle] = useState<Puzzle>(rememberedPuzzle);

  function choose(next: Puzzle) {
    setPuzzle(next);
    try {
      localStorage.setItem(PUZZLE_KEY, next);
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <h1 className="sr-only">Trainer</h1>
      <div className="px-3 pt-2">
        <Segmented label="Puzzle" options={PUZZLES} value={puzzle} onChange={choose} />
      </div>
      {puzzle === "222" ? (
        <CllTrainer data={data} />
      ) : (
        <DrillTrainer key={data.cuberId} cuberId={data.cuberId} eventId={puzzle} />
      )}
    </div>
  );
}
