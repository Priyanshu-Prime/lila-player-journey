import { useEffect } from "react";
import { GAME_SECONDS_PER_SECOND } from "./playback";
import { useApp } from "./store";

/** Advances `t` with requestAnimationFrame while playing. Real elapsed time drives it, so speed is frame-rate independent. */
export function usePlayback(): void {
  const playing = useApp((s) => s.playing);
  const mode = useApp((s) => s.mode);

  // Heat mode shows the whole match at once; pressing play means "watch it", so switch back.
  useEffect(() => {
    if (playing && mode === "heat") useApp.getState().setMode("replay");
  }, [playing, mode]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now(), raf = 0;
    const frame = (now: number) => {
      const { speed, step, setPlaying, match } = useApp.getState();
      step(((now - last) / 1000) * speed * GAME_SECONDS_PER_SECOND);
      last = now;
      if (useApp.getState().t >= (match?.duration ?? 0)) { setPlaying(false); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}
