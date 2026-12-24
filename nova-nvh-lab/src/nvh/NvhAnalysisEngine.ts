import { classifySpeedDependence, pearson, calculateEngineOrder } from "../agent/engines/calculations.ts";
import type { Provenance, SpectrumResult } from "../agent/types.ts";
import { dominantFrequencies, magnitudeSpectrum, rms } from "./fft.ts";

export interface NvhCapture {
  samples: number[];
  sampleRateHz: number;
  kind: "acoustic" | "vibration";
  provenance: Provenance;
}

export class NvhAnalysisEngine {
  analyse(capture: NvhCapture): SpectrumResult {
    if (capture.samples.length < 16) {
      throw new Error("At least 16 samples are required for spectrum analysis.");
    }
    const spectrum = magnitudeSpectrum(capture.samples, capture.sampleRateHz);
    const peaks = dominantFrequencies(spectrum, 1);
    const bins = spectrum.frequenciesHz.map((frequencyHz, i) => ({
      frequencyHz,
      magnitude: spectrum.magnitudes[i] ?? 0,
    }));
    return {
      kind: capture.kind,
      sampleRateHz: capture.sampleRateHz,
      fftSize: spectrum.fftSize,
      bins,
      rms: rms(capture.samples),
      peakFrequencyHz: peaks[0]?.frequencyHz ?? null,
      peakMagnitude: peaks[0]?.magnitude ?? null,
      provenance: capture.provenance,
    };
  }

  dominant(result: SpectrumResult, count = 5): { frequencyHz: number; magnitude: number }[] {
    return dominantFrequencies(
      {
        frequenciesHz: result.bins.map((b) => b.frequencyHz),
        magnitudes: result.bins.map((b) => b.magnitude),
        fftSize: result.fftSize,
        sampleRateHz: result.sampleRateHz,
      },
      count,
    );
  }

  orders(result: SpectrumResult, rpm: number): { frequencyHz: number; order: number; magnitude: number }[] {
    return this.dominant(result, 8).map((peak) => ({
      ...peak,
      order: calculateEngineOrder(peak.frequencyHz, rpm),
    }));
  }

  compare(before: SpectrumResult, after: SpectrumResult): {
    rmsDelta: number;
    peakDeltaHz: number | null;
    interpretation: string;
  } {
    const rmsDelta = after.rms - before.rms;
    const peakDeltaHz =
      before.peakFrequencyHz !== null && after.peakFrequencyHz !== null
        ? after.peakFrequencyHz - before.peakFrequencyHz
        : null;
    return {
      rmsDelta,
      peakDeltaHz,
      interpretation:
        "Comparison reports measured change only. A frequency shift or RMS reduction does not identify a failed or repaired component.",
    };
  }

  classifyDependence(points: { rpm: number; speedKph: number; amplitude: number }[]): {
    classification: ReturnType<typeof classifySpeedDependence>;
    rpmCorrelation: number | null;
    speedCorrelation: number | null;
    note: string;
  } {
    const rpmCorrelation = pearson(
      points.map((p) => p.rpm),
      points.map((p) => p.amplitude),
    );
    const speedCorrelation = pearson(
      points.map((p) => p.speedKph),
      points.map((p) => p.amplitude),
    );
    const classification = classifySpeedDependence({ rpmCorrelation, speedCorrelation });
    return {
      classification,
      rpmCorrelation,
      speedCorrelation,
      note:
        classification === "insufficient_evidence"
          ? "Insufficient paired RPM, speed and amplitude samples to distinguish engine-speed from road-speed vibration."
          : "Correlation is descriptive only and is not a component diagnosis.",
    };
  }
}
