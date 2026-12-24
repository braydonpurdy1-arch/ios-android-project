import type { ApprovalRequest, PermissionClass } from "../types.ts";
import { createId, nowUtc } from "../ids.ts";
import type { RecordStore } from "../memory/store.ts";

export class ApprovalManager {
  constructor(private readonly store: RecordStore) {}

  async request(action: PermissionClass, target: string, reason: string, ttlMs = 5 * 60_000): Promise<ApprovalRequest> {
    const created = Date.now();
    const record: ApprovalRequest = {
      id: createId("apr"),
      action,
      target,
      reason,
      status: "pending",
      createdAtUtc: nowUtc(),
      expiresAtUtc: new Date(created + ttlMs).toISOString(),
      decidedAtUtc: null,
    };
    await this.store.put("approvals", record);
    return record;
  }

  async decide(id: string, approved: boolean): Promise<ApprovalRequest> {
    const current = await this.store.get<ApprovalRequest>("approvals", id);
    if (!current) throw new Error("Approval request not found.");
    if (current.status !== "pending") throw new Error("Approval request is no longer pending.");
    if (Date.parse(current.expiresAtUtc) < Date.now()) {
      const expired = { ...current, status: "expired" as const, decidedAtUtc: nowUtc() };
      await this.store.put("approvals", expired);
      return expired;
    }
    const next: ApprovalRequest = {
      ...current,
      status: approved ? "approved" : "denied",
      decidedAtUtc: nowUtc(),
    };
    await this.store.put("approvals", next);
    return next;
  }

  async list(): Promise<ApprovalRequest[]> {
    const all = await this.store.list<ApprovalRequest>("approvals");
    return all.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
  }

  async consumeApproved(id: string, action: PermissionClass, target: string): Promise<boolean> {
    const current = await this.store.get<ApprovalRequest>("approvals", id);
    if (!current) return false;
    if (current.status !== "approved") return false;
    if (current.action !== action || current.target !== target) return false;
    if (Date.parse(current.expiresAtUtc) < Date.now()) return false;
    await this.store.put("approvals", { ...current, status: "expired", decidedAtUtc: nowUtc() });
    return true;
  }
}
