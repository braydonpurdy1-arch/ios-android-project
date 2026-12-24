import type { DiagnosticCase, SignalSample, VehicleProfile } from "../types.ts";
import type { BaselineEngine } from "./BaselineEngine.ts";

export interface HealthOverview {
  vehicle: string;
  transmissionVerification: string;
  openCases: number;
  verifiedFaults: number;
  suspectedSymptoms: number;
  signals: { signalId: string; status: string; value: number | string | null; unit: string }[];
  baselines: number;
  summary: string;
}

export class VehicleHealthEngine {
  constructor(private readonly baselines: BaselineEngine) {}

  async overview(profile: VehicleProfile, samples: SignalSample[], cases: DiagnosticCase[]): Promise<HealthOverview> {
    const baselineCount = (await this.baselines.list()).length;
    const signals = samples.map((sample) => ({
      signalId: sample.signalId,
      status: sample.provenance.verification,
      value: sample.provenance.verification === "unavailable" ? null : sample.value,
      unit: sample.unit,
    }));
    const live = signals.filter((s) => s.status === "verified_live").length;
    return {
      vehicle: profile.displayName,
      transmissionVerification: profile.specifications.transmissionVerification,
      openCases: cases.filter((c) => c.status !== "concluded").length,
      verifiedFaults: profile.verifiedFaults.length,
      suspectedSymptoms: profile.knownSymptoms.filter((s) => s.status !== "resolved").length,
      signals,
      baselines: baselineCount,
      summary:
        live === 0
          ? "No verified live vehicle telemetry is available. Health status is based on stored cases, owner records and local measurements only."
          : "Verified live signals are present.",
    };
  }
}
