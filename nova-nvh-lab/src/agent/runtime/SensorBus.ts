import type { Provenance, SignalSample, SpectrumResult, VerificationStatus } from "../types.ts";
import { monotonicMs, nowUtc } from "../ids.ts";

const TTL: Record<string, number> = {
  engine_rpm: 2000,
  vehicle_speed: 2000,
  coolant_temp: 10000,
  battery_voltage: 10000,
  trans_temp: 10000,
  gear: 5000,
  turbine_rpm: 2000,
  output_rpm: 2000,
  throttle: 2000,
  engine_load: 2000,
};

export interface DtcRecord {
  code: string;
  source: string;
  recordedAtUtc: string;
  verification: VerificationStatus;
}

export class SensorBus {
  private samples = new Map<string, SignalSample>();
  private history: SignalSample[] = [];
  private dtcs: DtcRecord[] = [];
  acoustic: SpectrumResult | null = null;
  vibration: SpectrumResult | null = null;
  lastAcousticSamples: { samples: number[]; sampleRateHz: number; provenance: Provenance } | null = null;
  lastVibrationSamples: { samples: number[]; sampleRateHz: number; provenance: Provenance } | null = null;

  ingest(sample: SignalSample): { accepted: boolean; reason?: string } {
    if (sample.provenance.verification === "verified_live") {
      return { accepted: false, reason: "This candidate has no validated live vehicle source. verified_live is rejected." };
    }
    if (sample.value !== null && typeof sample.value === "number" && !Number.isFinite(sample.value)) {
      return { accepted: false, reason: "Non-finite values are rejected." };
    }
    const previous = this.samples.get(sample.signalId);
    const previousMono = previous?.provenance.monotonicMs;
    const nextMono = sample.provenance.monotonicMs;
    if (previous && previousMono !== null && previousMono !== undefined && nextMono !== null && nextMono < previousMono) {
      return { accepted: false, reason: "Out-of-order sample rejected." };
    }
    this.samples.set(sample.signalId, sample);
    this.history.push(sample);
    if (this.history.length > 5000) this.history.shift();
    return { accepted: true };
  }

  ingestDtc(record: DtcRecord): void {
    this.dtcs.push(record);
  }

  snapshot(now = Date.now()): SignalSample[] {
    const ids = [
      "engine_rpm",
      "vehicle_speed",
      "coolant_temp",
      "battery_voltage",
      "trans_temp",
      "gear",
      "turbine_rpm",
      "output_rpm",
      "throttle",
      "engine_load",
    ];
    return ids.map((id) => this.read(id, now));
  }

  read(signalId: string, now = Date.now()): SignalSample {
    const sample = this.samples.get(signalId);
    const ttl = TTL[signalId] ?? 5000;
    if (!sample) {
      return {
        signalId,
        value: null,
        unit: unitFor(signalId),
        expiresAfterMs: ttl,
        provenance: unavailableProvenance("No sample has been ingested for this signal."),
      };
    }
    const observed = sample.provenance.observedAtUtc ? Date.parse(sample.provenance.observedAtUtc) : NaN;
    if (!Number.isFinite(observed) || now - observed > sample.expiresAfterMs) {
      return {
        ...sample,
        provenance: {
          ...sample.provenance,
          verification: "stale",
          notes: "Sample exceeded its freshness window.",
        },
      };
    }
    return sample;
  }

  historyFor(signalId: string, limit = 200): SignalSample[] {
    return this.history.filter((s) => s.signalId === signalId).slice(-limit);
  }

  getDtcs(): DtcRecord[] {
    return [...this.dtcs];
  }

  setAcoustic(result: SpectrumResult, samples: number[], sampleRateHz: number): void {
    this.acoustic = result;
    this.lastAcousticSamples = { samples, sampleRateHz, provenance: result.provenance };
  }

  setVibration(result: SpectrumResult, samples: number[], sampleRateHz: number): void {
    this.vibration = result;
    this.lastVibrationSamples = { samples, sampleRateHz, provenance: result.provenance };
  }
}

export function unavailableProvenance(notes: string): Provenance {
  return {
    sourceId: "none",
    verification: "unavailable",
    observedAtUtc: null,
    monotonicMs: monotonicMs(),
    quality: "unknown",
    notes,
  };
}

export function unitFor(signalId: string): string {
  switch (signalId) {
    case "engine_rpm":
    case "turbine_rpm":
    case "output_rpm":
      return "rpm";
    case "vehicle_speed":
      return "km/h";
    case "coolant_temp":
    case "trans_temp":
      return "°C";
    case "battery_voltage":
      return "V";
    case "throttle":
    case "engine_load":
      return "%";
    default:
      return "";
  }
}

export function makeSample(
  signalId: string,
  value: number | null,
  verification: VerificationStatus,
  sourceId: string,
): SignalSample {
  return {
    signalId,
    value,
    unit: unitFor(signalId),
    expiresAfterMs: TTL[signalId] ?? 5000,
    provenance: {
      sourceId,
      verification,
      observedAtUtc: nowUtc(),
      monotonicMs: monotonicMs(),
      quality: value === null ? "unknown" : "good",
    },
  };
}
