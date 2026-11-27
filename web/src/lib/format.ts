/** mm:ss for match time in seconds. */
export function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** "2026-02-10" -> "Feb 10" */
export function fmtDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${d}`;
}

export const shortId = (id: string) => id.slice(0, 8);

/** Feb 14 is a partial day in LILA's export. */
export const PARTIAL_DAYS = new Set(["2026-02-14"]);
