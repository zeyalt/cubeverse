"use client";

/**
 * Hold-to-start timer for the Trainer's drills: hold for half a second (red, then green), release to
 * start, then tap anywhere or press any key to stop. No inspection — a drill times one step.
 *
 * Timing follows the Practice tab: `performance.now()` at start and stop, with the running digits
 * written straight to `TimerDisplay` from an animation frame, never through React state.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { TimerDisplayHandle } from "@/components/kid/TimerDisplay";

export type HoldPhase = "idle" | "holding" | "ready" | "running";

const HOLD_MS = 500;
/** A stop this soon after starting is a slipped finger, not a solve. */
const MIN_CS = 30;

const typingIn = (target: EventTarget | null) =>
  target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);

export function useHoldTimer({
  display,
  onStop,
  disabled = false,
}: {
  display: RefObject<TimerDisplayHandle | null>;
  /** Called with the solve time in centiseconds. */
  onStop: (cs: number) => void;
  /** While true (a dialog is open, say) the space bar and the pad do nothing. */
  disabled?: boolean;
}) {
  const [phase, setPhaseState] = useState<HoldPhase>("idle");
  const phaseRef = useRef<HoldPhase>("idle");
  const startRef = useRef(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const raf = useRef(0);
  const onStopRef = useRef(onStop);
  useEffect(() => {
    onStopRef.current = onStop;
  }, [onStop]);

  const setPhase = (next: HoldPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  };

  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  const stop = useCallback(() => {
    if (phaseRef.current !== "running") return false;
    const cs = Math.floor((performance.now() - startRef.current) / 10);
    if (cs < MIN_CS) return true;
    cancelAnimationFrame(raf.current);
    setPhase("idle");
    if ("vibrate" in navigator) navigator.vibrate(30);
    onStopRef.current(cs);
    return true;
  }, []);

  /** Finger or space bar down. */
  const press = useCallback(() => {
    if (disabled || phaseRef.current !== "idle") return;
    setPhase("holding");
    holdTimer.current = setTimeout(() => {
      if (phaseRef.current === "holding") setPhase("ready");
    }, HOLD_MS);
  }, [disabled]);

  /** Finger or space bar up: start if held long enough, otherwise forget it. */
  const release = useCallback(() => {
    clearHold();
    if (phaseRef.current === "ready") {
      startRef.current = performance.now();
      setPhase("running");
      if ("vibrate" in navigator) navigator.vibrate(50);
      const tick = () => {
        display.current?.set(Math.floor((performance.now() - startRef.current) / 10));
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } else if (phaseRef.current === "holding") {
      setPhase("idle");
    }
  }, [display]);

  /** A scroll or a second finger took over: drop the hold. */
  const cancel = useCallback(() => {
    clearHold();
    if (phaseRef.current === "holding" || phaseRef.current === "ready") setPhase("idle");
  }, []);

  // While running, any tap anywhere or any key stops — and is swallowed, so the tap that stops
  // the clock can't also press a button or switch tabs underneath.
  useEffect(() => {
    if (phase !== "running") return;
    const onPointer = (event: PointerEvent) => {
      if (stop()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      // Swallowed whole: the space bar that stops the clock must not also arm the next solve.
      if (stop()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    // The click that follows the stopping pointerdown must not land either.
    const swallowClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      window.removeEventListener("click", swallowClick, true);
    };
    const onPointerArmed = (event: PointerEvent) => {
      onPointer(event);
      window.addEventListener("click", swallowClick, true);
      setTimeout(() => window.removeEventListener("click", swallowClick, true), 400);
    };
    window.addEventListener("pointerdown", onPointerArmed, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerArmed, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [phase, stop]);

  // Space bar: hold to arm, release to start.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || typingIn(event.target)) return;
      if (phaseRef.current === "running") return;
      event.preventDefault();
      press();
    };
    const up = (event: KeyboardEvent) => {
      if (event.code !== "Space" || typingIn(event.target)) return;
      if (phaseRef.current === "holding" || phaseRef.current === "ready") {
        event.preventDefault();
        release();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [press, release]);

  // Keep the screen awake while drilling, from the first press until the trainer unmounts. The
  // browser drops the lock when the page is hidden, so it's asked for again on the next press.
  const wake = useRef<{ release(): Promise<void> } | null>(null);
  useEffect(() => {
    if (phase !== "holding" || wake.current) return;
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void>; addEventListener(t: "release", f: () => void): void }> };
    };
    nav.wakeLock
      ?.request("screen")
      .then((lock) => {
        wake.current = lock;
        lock.addEventListener("release", () => {
          wake.current = null;
        });
      })
      .catch(() => {});
  }, [phase]);

  useEffect(
    () => () => {
      clearHold();
      cancelAnimationFrame(raf.current);
      void wake.current?.release().catch(() => {});
    },
    []
  );

  return { phase, press, release, cancel };
}
