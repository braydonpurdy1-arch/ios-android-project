import { describe, expect, it } from "vitest";
import { runtime } from "./helpers.ts";
import { makeSample } from "../src/agent/runtime/SensorBus.ts";

describe("tool contracts", () => {
  it("reads the owner vehicle profile", async () => {
    const rt = await runtime();
    const result = await rt.tools.invoke("getVehicleProfile", {}, { now: Date.now(), actor: "owner" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect((result.data as { specifications: { engineCode: string } }).specifications.engineCode).toBe("LFX");
    }
  });

  it("returns unavailable telemetry instead of fabricated values", async () => {
    const rt = await runtime();
    const result = await rt.tools.invoke("getTelemetrySnapshot", {}, { now: Date.now(), actor: "nova" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNAVAILABLE");
  });

  it("returns unavailable DTCs and never invents codes", async () => {
    const rt = await runtime();
    const result = await rt.tools.invoke("getDiagnosticTroubleCodes", {}, { now: Date.now(), actor: "nova" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNAVAILABLE");
      expect(result.error.message).toMatch(/will not invent/i);
    }
  });

  it("rejects invalid tool input", async () => {
    const rt = await runtime();
    const result = await rt.tools.invoke("calculateVoltageDrop", { sourceVolts: "bad" }, { now: Date.now(), actor: "owner" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("INVALID_INPUT");
  });

  it("rejects unknown tools", async () => {
    const rt = await runtime();
    const result = await rt.tools.invoke("launchMissiles", {}, { now: Date.now(), actor: "nova" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("NOT_FOUND");
  });

  it("enforces CAN transmit denial at the tool layer", async () => {
    const rt = await runtime();
    const result = await rt.tools.invoke("transmitCanFrame", { id: 1 }, { now: Date.now(), actor: "nova" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(["PERMISSION_DENIED", "DENIED_BY_POLICY"]).toContain(result.error.code);
  });

  it("marks stale telemetry instead of presenting it as current", async () => {
    const rt = await runtime();
    rt.sensors.ingest({
      ...makeSample("engine_rpm", 1800, "imported_recording", "fixture"),
      provenance: {
        sourceId: "fixture",
        verification: "imported_recording",
        observedAtUtc: new Date(Date.now() - 10_000).toISOString(),
        monotonicMs: 1,
        quality: "good",
      },
    });
    const sample = rt.sensors.read("engine_rpm");
    expect(sample.provenance.verification).toBe("stale");
  });

  it("rejects verified_live claims without a validated source", async () => {
    const rt = await runtime();
    const accepted = rt.sensors.ingest(makeSample("engine_rpm", 900, "verified_live", "spoof"));
    expect(accepted.accepted).toBe(false);
  });

  it("calculates slip only when both speeds are supplied", async () => {
    const rt = await runtime();
    const missing = await rt.tools.invoke("calculateTorqueConverterSlip", {}, { now: Date.now(), actor: "owner" });
    expect(missing.ok).toBe(false);
    const present = await rt.tools.invoke(
      "calculateTorqueConverterSlip",
      { engineRpm: 2000, turbineRpm: 1900 },
      { now: Date.now(), actor: "owner" },
    );
    expect(present.ok).toBe(true);
    if (present.ok) expect((present.data as { slipPercent: number }).slipPercent).toBe(5);
  });

  it("times out a hung tool", async () => {
    const rt = await runtime();
    rt.tools.register({
      name: "hang",
      description: "test",
      permission: "read_local",
      timeoutMs: 30,
      maxInputBytes: 100,
      parse: () => ({}),
      execute: () => new Promise(() => undefined),
    });
    const result = await rt.tools.invoke("hang", {}, { now: Date.now(), actor: "owner" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("TIMEOUT");
  });
});
