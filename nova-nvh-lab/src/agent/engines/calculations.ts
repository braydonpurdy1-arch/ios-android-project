export function calculateEngineOrder(frequencyHz: number, rpm: number): number {
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    throw new Error("frequencyHz must be a non-negative finite number.");
  }
  if (!Number.isFinite(rpm) || rpm <= 0) {
    throw new Error("rpm must be a positive finite number.");
  }
  return (frequencyHz * 60) / rpm;
}

export function frequencyFromOrder(order: number, rpm: number): number {
  if (!Number.isFinite(order) || order < 0) {
    throw new Error("order must be a non-negative finite number.");
  }
  if (!Number.isFinite(rpm) || rpm <= 0) {
    throw new Error("rpm must be a positive finite number.");
  }
  return (order * rpm) / 60;
}

/** Four-stroke firing frequency. V6 fires three times per crank revolution. */
export function fourStrokeFiringFrequencyHz(rpm: number, cylinders: number): number {
  if (!Number.isInteger(cylinders) || cylinders <= 0) {
    throw new Error("cylinders must be a positive integer.");
  }
  if (!Number.isFinite(rpm) || rpm <= 0) {
    throw new Error("rpm must be a positive finite number.");
  }
  return (rpm / 60) * (cylinders / 2);
}

export function calculateGearRatio(inputRpm: number, outputRpm: number): number {
  if (!Number.isFinite(inputRpm) || inputRpm <= 0) {
    throw new Error("inputRpm must be a positive finite number.");
  }
  if (!Number.isFinite(outputRpm) || outputRpm <= 0) {
    throw new Error("outputRpm must be a positive finite number.");
  }
  return inputRpm / outputRpm;
}

export function calculateTorqueConverterSlipPercent(engineRpm: number, turbineRpm: number): number {
  if (!Number.isFinite(engineRpm) || engineRpm <= 0) {
    throw new Error("engineRpm must be a positive finite number.");
  }
  if (!Number.isFinite(turbineRpm) || turbineRpm < 0) {
    throw new Error("turbineRpm must be a non-negative finite number.");
  }
  return ((engineRpm - turbineRpm) / engineRpm) * 100;
}

export function calculateVoltageDrop(sourceVolts: number, loadVolts: number): number {
  if (!Number.isFinite(sourceVolts) || !Number.isFinite(loadVolts)) {
    throw new Error("Voltages must be finite numbers.");
  }
  return sourceVolts - loadVolts;
}

export function mean(values: number[]): number {
  if (values.length === 0) throw new Error("mean requires at least one value.");
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function stddev(values: number[]): number {
  if (values.length < 2) throw new Error("stddev requires at least two values.");
  const m = mean(values);
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function zScore(value: number, baselineMean: number, baselineStddev: number): number {
  if (!Number.isFinite(baselineStddev) || baselineStddev <= 0) {
    throw new Error("baselineStddev must be positive.");
  }
  return (value - baselineMean) / baselineStddev;
}

export function classifySpeedDependence(input: {
  rpmCorrelation: number | null;
  speedCorrelation: number | null;
}): "engine_speed" | "road_speed" | "insufficient_evidence" | "mixed" {
  const { rpmCorrelation, speedCorrelation } = input;
  if (rpmCorrelation === null || speedCorrelation === null) return "insufficient_evidence";
  const rpmStrong = Math.abs(rpmCorrelation) >= 0.7;
  const speedStrong = Math.abs(speedCorrelation) >= 0.7;
  if (rpmStrong && !speedStrong) return "engine_speed";
  if (speedStrong && !rpmStrong) return "road_speed";
  if (rpmStrong && speedStrong) return "mixed";
  return "insufficient_evidence";
}

export function pearson(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const vx = xs[i]! - mx;
    const vy = ys[i]! - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}
