/** Canvas code cannot use CSS variables directly, so read the token values once from tokens.css. */
export interface Tokens {
  human: string; bot: string; loot: string; death: string; storm: string;
  accent: string; halo: string; scrim: string; text: string; text3: string;
}

const NAMES: Record<keyof Tokens, string> = {
  human: "--human", bot: "--bot", loot: "--loot", death: "--death", storm: "--storm",
  accent: "--accent", halo: "--halo", scrim: "--scrim", text: "--text", text3: "--text-3",
};

let cached: Tokens | null = null;

export function tokens(): Tokens {
  if (cached) return cached;
  const style = getComputedStyle(document.documentElement);
  cached = Object.fromEntries(
    Object.entries(NAMES).map(([k, v]) => [k, style.getPropertyValue(v).trim()]),
  ) as unknown as Tokens;
  return cached;
}
