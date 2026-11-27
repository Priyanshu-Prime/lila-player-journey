import type { StateCreator } from "zustand";
import type { AppState } from "./store";

// OWNED BY TASK "playback". Add fields/actions here if needed; keep the existing ones.
export const SPEEDS = [0.5, 1, 2, 4, 8] as const;
/** 1x plays 10 game-seconds per real second (positions are sampled every 5 s). */
export const GAME_SECONDS_PER_SECOND = 10;

export interface PlaybackSlice {
  t: number;
  playing: boolean;
  speed: number;
  setT(t: number): void;
  setPlaying(p: boolean): void;
  togglePlay(): void;
  setSpeed(s: number): void;
  step(dt: number): void;
}

export const createPlaybackSlice: StateCreator<AppState, [], [], PlaybackSlice> = (set, get) => {
  const clampT = (t: number) => Math.max(0, Math.min(get().match?.duration ?? 0, t));
  return {
    t: 0,
    playing: false,
    speed: 2,
    setT: (t) => set({ t: clampT(t) }),
    setPlaying: (playing) => set({ playing }),
    togglePlay: () => set({ playing: !get().playing }),
    setSpeed: (speed) => set({ speed }),
    step: (dt) => set({ t: clampT(get().t + dt) }),
  };
};
