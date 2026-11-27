import { SPEEDS } from "./playback";

export type ShortcutAction =
  | "toggle" | "zone" | "escape" | "home" | "end"
  | { seek: number }
  | { speed: number };

/** Seconds per arrow press; Shift jumps further (Rocket League replay grammar). */
export const SEEK_STEP = 5;
export const SEEK_STEP_SHIFT = 30;

/** Pure key -> action map, so the keyboard grammar is testable without a DOM. */
export function keyToAction(key: string, shiftKey: boolean): ShortcutAction | null {
  switch (key) {
    case " ": return "toggle";
    case "ArrowLeft": return { seek: -(shiftKey ? SEEK_STEP_SHIFT : SEEK_STEP) };
    case "ArrowRight": return { seek: shiftKey ? SEEK_STEP_SHIFT : SEEK_STEP };
    case "z": case "Z": return "zone";
    case "Escape": return "escape";
    case "Home": return "home";
    case "End": return "end";
  }
  const n = Number(key);
  if (Number.isInteger(n) && n >= 1 && n <= SPEEDS.length) return { speed: SPEEDS[n - 1] };
  return null;
}
