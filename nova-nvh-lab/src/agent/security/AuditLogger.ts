import type { AuditEvent } from "../types.ts";
import { createId, nowUtc } from "../ids.ts";
import type { RecordStore } from "../memory/store.ts";

const SECRET_KEYS = /token|secret|password|authorization|api[_-]?key/i;

export class AuditLogger {
  constructor(private readonly store: RecordStore) {}

  async record(event: Omit<AuditEvent, "id" | "atUtc">): Promise<AuditEvent> {
    const safe: AuditEvent = {
      id: createId("aud"),
      atUtc: nowUtc(),
      ...event,
      details: redact(event.details),
    };
    await this.store.put("audit", safe);
    return safe;
  }

  async list(limit = 200): Promise<AuditEvent[]> {
    const all = await this.store.list<AuditEvent>("audit");
    return all.sort((a, b) => b.atUtc.localeCompare(a.atUtc)).slice(0, limit);
  }
}

function redact(details: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    out[key] = SECRET_KEYS.test(key) ? "[redacted]" : value;
  }
  return out;
}
