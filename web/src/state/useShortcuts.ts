import { useEffect } from "react";
import { keyToAction } from "./shortcuts";
import { useApp } from "./store";

/** Typing in a form control must not trigger shortcuts. Esc always works; on the scrubber, Space does too. */
function isTyping(el: EventTarget | null, key: string): boolean {
  if (!(el instanceof HTMLElement) || key === "Escape") return false;
  if (el instanceof HTMLInputElement && el.type === "range") return key !== " ";  // arrows move the slider natively
  return el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
}

/** Window-level keyboard grammar (+, -, 0 belong to MapCanvas). */
export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target, e.key)) return;
      const action = keyToAction(e.key, e.shiftKey);
      if (!action) return;
      const s = useApp.getState();
      if (action === "toggle") { e.preventDefault(); s.togglePlay(); }
      else if (action === "zone") s.setZoning(!s.zoning);
      else if (action === "escape") { if (s.zoning) s.setZoning(false); else if (s.focusId) s.setFocus(null); else if (s.zone) s.setZone(null); }
      else if (action === "home") { s.setMode("replay"); s.setT(0); }
      else if (action === "end") { s.setMode("replay"); s.setT(s.match?.duration ?? 0); }
      else if ("seek" in action) { e.preventDefault(); s.setMode("replay"); s.step(action.seek); }
      else s.setSpeed(action.speed);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
