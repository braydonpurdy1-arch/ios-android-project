import type { PermissionClass } from "../types.ts";

const AUTO_ALLOW: ReadonlySet<PermissionClass> = new Set([
  "read_local",
  "write_local",
  "measure_local",
  "export_local",
]);

const ALWAYS_DENY: ReadonlySet<PermissionClass> = new Set([
  "vehicle_control",
  "can_transmit",
  "ecu_program",
  "actuator_control",
  "firmware",
  "privilege_escalation",
]);

const APPROVAL_REQUIRED: ReadonlySet<PermissionClass> = new Set([
  "cloud_ai",
  "external_share",
  "github_modify",
  "production_deploy",
  "credential_change",
  "security_policy",
  "destructive",
  "delete_local",
]);

export type PermissionDecision =
  | { allowed: true }
  | { allowed: false; reason: string; approvalRequired: boolean };

export class PermissionManager {
  private readonly grants = new Set<PermissionClass>();

  constructor() {
    for (const permission of AUTO_ALLOW) this.grants.add(permission);
  }

  snapshot(): PermissionClass[] {
    return [...this.grants];
  }

  /** The model cannot call this. Only the owner-facing runtime may grant. */
  grantFromOwner(permission: PermissionClass): PermissionDecision {
    if (ALWAYS_DENY.has(permission)) {
      return { allowed: false, reason: `${permission} is disabled at the tool execution layer.`, approvalRequired: false };
    }
    this.grants.add(permission);
    return { allowed: true };
  }

  revoke(permission: PermissionClass): void {
    if (AUTO_ALLOW.has(permission)) return;
    this.grants.delete(permission);
  }

  check(permission: PermissionClass): PermissionDecision {
    if (ALWAYS_DENY.has(permission)) {
      return {
        allowed: false,
        reason: `${permission} is disabled. Vehicle-control, CAN transmission, ECU programming, actuator control, firmware and privilege escalation cannot be enabled in this candidate.`,
        approvalRequired: false,
      };
    }
    if (APPROVAL_REQUIRED.has(permission) && !this.grants.has(permission)) {
      return {
        allowed: false,
        reason: `${permission} requires explicit owner approval.`,
        approvalRequired: true,
      };
    }
    if (!this.grants.has(permission) && !AUTO_ALLOW.has(permission)) {
      return { allowed: false, reason: `${permission} is denied by default.`, approvalRequired: APPROVAL_REQUIRED.has(permission) };
    }
    return { allowed: true };
  }
}
