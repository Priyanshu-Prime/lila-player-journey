import { Crosshair, Link, SquareDashed } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { filterMatches } from "../lib/matchList";
import { MAP_IDS, MAP_LABELS } from "../lib/schema";
import { serialize } from "../state/url";
import { useApp } from "../state/store";
import "./TopBar.css";

type CopyState = "idle" | "copied" | "failed";
const COPY_LABEL: Record<CopyState, string> = { idle: "Copy link", copied: "Link copied", failed: "Copy failed" };

/** Fallback for when the async clipboard API is unavailable: copy from a hidden, selected textarea. */
function legacyCopy(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;opacity:0;pointer-events:none";
  const back = document.activeElement as HTMLElement | null;   // selecting moves focus; give it back afterwards
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);   // iOS ignores select() on a readonly field
  try { return document.execCommand("copy"); } catch { return false; } finally { ta.remove(); back?.focus(); }
}

/** Copies the current URL; the label confirms for a moment so the click never feels silent. */
function useCopyLink() {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    const url = window.location.origin + window.location.pathname + serialize(useApp.getState());
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState(legacyCopy(url) ? "copied" : "failed");  // clipboard API blocked (permissions, older browsers, non-HTTPS)
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };
  return { label: COPY_LABEL[state], copy };
}

export function TopBar() {
  const index = useApp((s) => s.index);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const mode = useApp((s) => s.mode);
  const zoning = useApp((s) => s.zoning);
  const { setMap, setMode, setZoning } = useApp.getState();
  const link = useCopyLink();

  return (
    <header className="top">
      <div className="brand">
        <Crosshair size={20} color="var(--accent)" aria-hidden="true" />
        <b>Recon</b>
        <span>LILA BLACK journeys</span>
      </div>
      <div className="seg" role="group" aria-label="Map">
        {MAP_IDS.map((id) => (
          <button key={id} aria-pressed={map === id} onClick={() => setMap(id)}>
            {MAP_LABELS[id]}
            {index && <span className="num">{filterMatches(index, id, days).length}</span>}
          </button>
        ))}
      </div>
      <div className="seg" role="group" aria-label="Mode">
        <button aria-pressed={mode === "replay"} onClick={() => setMode("replay")}>Replay</button>
        <button aria-pressed={mode === "heat"} onClick={() => setMode("heat")}>Heatmap</button>
      </div>
      <div className="spacer" />
      <button className={zoning ? "btn primary" : "btn"} aria-pressed={zoning} title="Draw a zone (Z)" onClick={() => setZoning(!zoning)}>
        <SquareDashed size={16} aria-hidden="true" />Zone
      </button>
      <button className="btn primary" onClick={() => void link.copy()}>
        <Link size={16} aria-hidden="true" />
        {link.label}
        <span className="sr-only" role="status" aria-live="polite">{link.label}</span>
      </button>
    </header>
  );
}
