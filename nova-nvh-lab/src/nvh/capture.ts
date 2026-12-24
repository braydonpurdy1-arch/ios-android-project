import { monotonicMs, nowUtc } from "../agent/ids.ts";
import type { Provenance } from "../agent/types.ts";
import { NvhAnalysisEngine } from "./NvhAnalysisEngine.ts";

export async function captureMicrophone(durationMs = 1500): Promise<{
  samples: number[];
  sampleRateHz: number;
  provenance: Provenance;
}> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone capture is unavailable in this environment.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  try {
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    const samples: number[] = [];
    const started = performance.now();
    while (performance.now() - started < durationMs) {
      analyser.getFloatTimeDomainData(buffer);
      for (let i = 0; i < buffer.length; i += 8) samples.push(buffer[i] ?? 0);
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    const sampleRateHz = context.sampleRate / 8;
    await context.close();
    return {
      samples,
      sampleRateHz,
      provenance: {
        sourceId: "browser-microphone",
        verification: "browser_sensor",
        observedAtUtc: nowUtc(),
        monotonicMs: monotonicMs(),
        quality: samples.length > 16 ? "good" : "degraded",
        notes: "Browser microphone capture. Not a calibrated acoustic instrument.",
      },
    };
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}

export function captureAccelerometer(durationMs = 1500): Promise<{
  samples: number[];
  sampleRateHz: number;
  provenance: Provenance;
}> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof DeviceMotionEvent === "undefined") {
      reject(new Error("DeviceMotion is unavailable."));
      return;
    }
    const samples: number[] = [];
    const started = performance.now();
    const onMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      samples.push(mag);
    };
    window.addEventListener("devicemotion", onMotion);
    window.setTimeout(() => {
      window.removeEventListener("devicemotion", onMotion);
      if (samples.length < 16) {
        reject(new Error("Insufficient accelerometer samples. Permission may have been denied or the device has no motion sensor."));
        return;
      }
      const elapsed = Math.max(0.001, (performance.now() - started) / 1000);
      resolve({
        samples,
        sampleRateHz: samples.length / elapsed,
        provenance: {
          sourceId: "browser-devicemotion",
          verification: "browser_sensor",
          observedAtUtc: nowUtc(),
          monotonicMs: monotonicMs(),
          quality: "degraded",
          notes: "Phone/tablet DeviceMotion magnitude. Not a calibrated chassis accelerometer.",
        },
      });
    }, durationMs);
  });
}

export function analyseCapture(
  engine: NvhAnalysisEngine,
  capture: { samples: number[]; sampleRateHz: number; provenance: Provenance },
  kind: "acoustic" | "vibration",
) {
  return engine.analyse({ ...capture, kind });
}
