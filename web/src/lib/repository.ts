import type { DataIndex, HeatmapFile, MapId, MatchDetail } from "./schema";

/** Components and hooks never call fetch directly; they go through this interface (tests can pass a fake). */
export interface DataRepository {
  getIndex(): Promise<DataIndex>;
  getMatch(id: string): Promise<MatchDetail>;
  getHeatmap(map: MapId): Promise<HeatmapFile>;
}

export class DataLoadError extends Error {
  constructor(public readonly file: string, cause: string) {
    super(`Could not load ${file}: ${cause}`);
  }
}

/** Reads the static files in web/public/data. Each file is fetched once and cached. */
export class StaticRepository implements DataRepository {
  private cache = new Map<string, Promise<unknown>>();

  constructor(private readonly base = `${import.meta.env.BASE_URL}data/`) {}

  getIndex() { return this.load<DataIndex>("index.json"); }
  getMatch(id: string) { return this.load<MatchDetail>(`matches/${id}.json`); }
  getHeatmap(map: MapId) { return this.load<HeatmapFile>(`heatmaps/${map}.json`); }

  private load<T>(file: string): Promise<T> {
    let p = this.cache.get(file);
    if (!p) {
      p = fetch(this.base + file).then(async (r) => {
        if (!r.ok) throw new DataLoadError(file, `HTTP ${r.status}`);
        return r.json();
      }).catch((e: unknown) => {
        this.cache.delete(file);  // allow Retry
        throw e instanceof DataLoadError ? e : new DataLoadError(file, String(e));
      });
      this.cache.set(file, p);
    }
    return p as Promise<T>;
  }
}

export const repository: DataRepository = new StaticRepository();
