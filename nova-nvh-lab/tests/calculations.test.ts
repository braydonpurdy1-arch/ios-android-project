import { describe, expect, it } from "vitest";
import {
  calculateEngineOrder,
  calculateGearRatio,
  calculateTorqueConverterSlipPercent,
  calculateVoltageDrop,
  classifySpeedDependence,
  fourStrokeFiringFrequencyHz,
} from "../src/agent/engines/calculations.ts";
import { generateSine, magnitudeSpectrum } from "../src/nvh/fft.ts";
import { NvhAnalysisEngine } from "../src/nvh/NvhAnalysisEngine.ts";

describe("deterministic calculations", () => {
  it("computes engine order, firing frequency, ratio, slip and voltage drop", () => {
    expect(calculateEngineOrder(90, 1800)).toBe(3);
    expect(fourStrokeFiringFrequencyHz(1800, 6)).toBe(90);
    expect(calculateGearRatio(2000, 1000)).toBe(2);
    expect(calculateTorqueConverterSlipPercent(2000, 1900)).toBe(5);
    expect(calculateVoltageDrop(14.2, 13.7)).toBeCloseTo(0.5);
  });

  it("refuses invalid calculation inputs", () => {
    expect(() => calculateEngineOrder(90, 0)).toThrow();
    expect(() => calculateGearRatio(1000, 0)).toThrow();
  });

  it("classifies speed dependence only with correlation evidence", () => {
    expect(classifySpeedDependence({ rpmCorrelation: null, speedCorrelation: 0.9 })).toBe("insufficient_evidence");
    expect(classifySpeedDependence({ rpmCorrelation: 0.91, speedCorrelation: 0.1 })).toBe("engine_speed");
    expect(classifySpeedDependence({ rpmCorrelation: 0.2, speedCorrelation: 0.88 })).toBe("road_speed");
  });
});

describe("NVH FFT", () => {
  it("finds a 100 Hz sine peak", () => {
    const samples = generateSine(100, 2048, 1);
    const spectrum = magnitudeSpectrum(samples, 2048, 2048);
    let peak = 0;
    let mag = 0;
    for (let i = 1; i < spectrum.magnitudes.length; i += 1) {
      if ((spectrum.magnitudes[i] ?? 0) > mag) {
        mag = spectrum.magnitudes[i] ?? 0;
        peak = spectrum.frequenciesHz[i] ?? 0;
      }
    }
    expect(peak).toBeGreaterThan(98);
    expect(peak).toBeLessThan(102);
  });

  it("does not claim a failed component from spectrum comparison", () => {
    const engine = new NvhAnalysisEngine();
    const provenance = {
      sourceId: "test",
      verification: "imported_recording" as const,
      observedAtUtc: new Date().toISOString(),
      monotonicMs: 1,
      quality: "good" as const,
    };
    const before = engine.analyse({ samples: Array.from(generateSine(80, 2048, 0.5)), sampleRateHz: 2048, kind: "acoustic", provenance });
    const after = engine.analyse({ samples: Array.from(generateSine(80, 2048, 0.5, 0.4)), sampleRateHz: 2048, kind: "acoustic", provenance });
    const comparison = engine.compare(before, after);
    expect(comparison.interpretation).toMatch(/does not identify a failed/);
    expect(comparison.rmsDelta).toBeLessThan(0);
  });
});
