export type StoreName =
  | "meta"
  | "vehicle"
  | "cases"
  | "observations"
  | "recordings"
  | "baselines"
  | "repairs"
  | "research"
  | "learning"
  | "decisions"
  | "tasks"
  | "permissions"
  | "activity"
  | "approvals"
  | "audit"
  | "telemetry"
  | "spectra";

export interface RecordStore {
  get<T>(store: StoreName, id: string): Promise<T | undefined>;
  put<T extends { id: string }>(store: StoreName, value: T): Promise<void>;
  delete(store: StoreName, id: string): Promise<void>;
  list<T>(store: StoreName): Promise<T[]>;
  clear(store: StoreName): Promise<void>;
  clearAll(): Promise<void>;
}

export class InMemoryStore implements RecordStore {
  private readonly data = new Map<StoreName, Map<string, unknown>>();

  private bucket(store: StoreName): Map<string, unknown> {
    let map = this.data.get(store);
    if (!map) {
      map = new Map();
      this.data.set(store, map);
    }
    return map;
  }

  async get<T>(store: StoreName, id: string): Promise<T | undefined> {
    return this.bucket(store).get(id) as T | undefined;
  }

  async put<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
    this.bucket(store).set(value.id, structuredClone(value));
  }

  async delete(store: StoreName, id: string): Promise<void> {
    this.bucket(store).delete(id);
  }

  async list<T>(store: StoreName): Promise<T[]> {
    return [...this.bucket(store).values()].map((v) => structuredClone(v) as T);
  }

  async clear(store: StoreName): Promise<void> {
    this.bucket(store).clear();
  }

  async clearAll(): Promise<void> {
    this.data.clear();
  }
}
