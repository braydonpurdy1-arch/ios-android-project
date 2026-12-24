export interface SyncStatus {
  enabled: boolean;
  available: boolean;
  reason: string;
  pendingOperations: number;
}

export class SecureSyncAdapter {
  private pending: unknown[] = [];

  status(): SyncStatus {
    return {
      enabled: false,
      available: false,
      reason: "Secure sync is disabled. No vehicle, audio or personal data leaves this device unless the owner later enables an approved transport.",
      pendingOperations: this.pending.length,
    };
  }

  enqueue(_operation: unknown): never {
    throw new Error("Sync is unavailable until an owner-approved transport is configured.");
  }
}
