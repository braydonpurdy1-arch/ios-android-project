import type { EvidenceItem, EvidenceKind } from "../types.ts";
import { createId, nowUtc } from "../ids.ts";
import type { RecordStore } from "../memory/store.ts";

export class EvidenceManager {
  constructor(private readonly store: RecordStore) {}

  async add(input: {
    kind: EvidenceKind;
    statement: string;
    source: string;
    caseId?: string;
    confidence?: number;
    relatedTool?: string;
  }): Promise<EvidenceItem> {
    const item: EvidenceItem = {
      id: createId("ev"),
      recordedAtUtc: nowUtc(),
      ...input,
    };
    await this.store.put("observations", item);
    return item;
  }

  async list(caseId?: string): Promise<EvidenceItem[]> {
    const all = await this.store.list<EvidenceItem>("observations");
    const filtered = caseId ? all.filter((item) => item.caseId === caseId) : all;
    return filtered.sort((a, b) => b.recordedAtUtc.localeCompare(a.recordedAtUtc));
  }

  async search(query: string): Promise<EvidenceItem[]> {
    const q = query.toLowerCase();
    const all = await this.list();
    return all.filter((item) => item.statement.toLowerCase().includes(q) || item.source.toLowerCase().includes(q));
  }
}
