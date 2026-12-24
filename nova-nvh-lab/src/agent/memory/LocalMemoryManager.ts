import { SCHEMA_VERSION, type VehicleProfile } from "../types.ts";
import { createDefaultVehicleProfile, DEFAULT_VEHICLE_ID } from "./vehicleProfile.ts";
import type { RecordStore, StoreName } from "./store.ts";
import { nowUtc } from "../ids.ts";

export interface MemoryMeta {
  id: string;
  schemaVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export class LocalMemoryManager {
  constructor(private readonly store: RecordStore) {}

  async initialise(): Promise<VehicleProfile> {
    const meta = await this.store.get<MemoryMeta>("meta", "schema");
    if (!meta) {
      await this.store.put("meta", {
        id: "schema",
        schemaVersion: SCHEMA_VERSION,
        createdAtUtc: nowUtc(),
        updatedAtUtc: nowUtc(),
      });
    } else if (meta.schemaVersion !== SCHEMA_VERSION) {
      await this.migrate(meta.schemaVersion, SCHEMA_VERSION);
    }

    const existing = await this.store.get<VehicleProfile & { id: string }>("vehicle", DEFAULT_VEHICLE_ID);
    if (existing) return existing;
    const profile = createDefaultVehicleProfile();
    await this.store.put("vehicle", { ...profile, id: profile.vehicleId });
    return profile;
  }

  async migrate(from: number, to: number): Promise<void> {
    await this.store.put("meta", {
      id: "schema",
      schemaVersion: to,
      createdAtUtc: nowUtc(),
      updatedAtUtc: nowUtc(),
      migratedFrom: from,
    });
  }

  async getVehicleProfile(): Promise<VehicleProfile> {
    const existing = await this.store.get<VehicleProfile & { id: string }>("vehicle", DEFAULT_VEHICLE_ID);
    if (!existing) return this.initialise();
    return existing;
  }

  async updateVehicleProfile(
    patch: Partial<VehicleProfile>,
    options: { ownerEdit: boolean },
  ): Promise<VehicleProfile> {
    const current = await this.getVehicleProfile();
    if (current.confirmedFieldsLocked && !options.ownerEdit) {
      throw new Error("Confirmed vehicle information cannot be modified without an explicit owner edit.");
    }
    const next: VehicleProfile = {
      ...current,
      ...patch,
      specifications: patch.specifications ?? current.specifications,
      schemaVersion: SCHEMA_VERSION,
      vehicleId: current.vehicleId,
      confirmedFieldsLocked: patch.confirmedFieldsLocked ?? current.confirmedFieldsLocked,
      updatedAtUtc: nowUtc(),
    };
    await this.store.put("vehicle", { ...next, id: next.vehicleId });
    return next;
  }

  async exportAll(): Promise<Record<string, unknown>> {
    const stores: StoreName[] = [
      "meta",
      "vehicle",
      "cases",
      "observations",
      "recordings",
      "baselines",
      "repairs",
      "research",
      "learning",
      "decisions",
      "tasks",
      "permissions",
      "activity",
      "approvals",
      "audit",
      "telemetry",
      "spectra",
    ];
    const dump: Record<string, unknown> = { schemaVersion: SCHEMA_VERSION, exportedAtUtc: nowUtc() };
    for (const name of stores) {
      dump[name] = await this.store.list(name);
    }
    return dump;
  }

  async deleteAllOwnerData(): Promise<void> {
    await this.store.clearAll();
    await this.initialise();
  }

  get raw(): RecordStore {
    return this.store;
  }
}
