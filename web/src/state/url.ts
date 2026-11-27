import type { AppState } from "./store";

// OWNED BY TASK "filters-url". Shareable state in the URL hash.

/** Parse the URL hash into initial state (applied once when the store is created). */
export function readUrlState(): Partial<AppState> {
  return {};
}

/** Keep the URL hash in step with the store (replaceState, debounced). */
export function useUrlSync(): void {}
