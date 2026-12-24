import type { BaselineKind, BaselineRecord } from "../types.ts";
import { SCHEMA_VERSION } from "../types.ts";
import { nowUtc } from "../ids.ts";
import { mean, stddev, zScore } from "./calculations.ts";
import type { RecordStore } from "../memory/store.ts";

export const MIN_BASELINE_SAMPLES = 20;
export const DEVIATION_Z = 3;

export class BaselineEngine {
  constructor(private readonly store: RecordStore) {}

  async consider(kind: BaselineKind, samples: number[], unit: string, healthyCandidate: boolean): Promise<{
    established: boolean;
    reason: string;
    baseline?: BaselineRecord;
  }> {
    const valid = samples.filter((v) => Number.isFinite(v));
    if (valid.length < MIN_BASELINE_SAMPLES) {
      return {
        established: false,
        reason: `Need ${MIN_BASELINE_SAMPLES} valid samples before establishing a ${kind} baseline. Have ${valid.length}.`,
      };
    }
    if (!healthyCandidate) {
      return {
        established: false,
        reason: "Abnormal existing behaviour is not stored as a healthy baseline.",
      };
    }
    const record: BaselineRecord = {
      schemaVersion: SCHEMA_VERSION,
      id: `baseline_${kind}`,
      kind,
      sampleCount: valid.length,
      mean: mean(valid),
      stddev: stddev(valid),
      min: Math.min(...valid),
      max: Math.max(...valid),
      unit,
      establishedAtUtc: nowUtc(),
      healthyCandidate: true,
      notes: "Established from valid samples using sample mean and sample standard deviation.",
    };
    await this.store.put("baselines", record);
    return { established: true, reason: "Baseline established.", baseline: record };
  }

  async evaluate(kind: BaselineKind, value: number): Promise<{
    status: "no_baseline" | "within_baseline" | "deviation";
    z: number | null;
    baseline: BaselineRecord | null;
    method: string;
  }> {
    const baseline = (await this.store.get<BaselineRecord>("baselines", `baseline_${kind}`)) ?? null;
    if (!baseline) {
      return { status: "no_baseline", z: null, baseline: null, method: "Requires an established baseline." };
    }
    if (baseline.stddev === 0) {
      const deviation = value !== baseline.mean;
      return {
        status: deviation ? "deviation" : "within_baseline",
        z: null,
        baseline,
        method: "Zero-variance baseline: any change from the mean is flagged.",
      };
    }
    const z = zScore(value, baseline.mean, baseline.stddev);
    return {
      status: Math.abs(z) >= DEVIATION_Z ? "deviation" : "within_baseline",
      z,
      baseline,
      method: `Absolute z-score threshold ${DEVIATION_Z} using sample mean and sample standard deviation.`,
    };
  }

  async list(): Promise<BaselineRecord[]> {
    return this.store.list<BaselineRecord>("baselines");
  }
}
