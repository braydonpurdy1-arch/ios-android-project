import { describe, expect, it } from "vitest";
import { runtime } from "./helpers.ts";
import { MIN_BASELINE_SAMPLES } from "../src/agent/engines/BaselineEngine.ts";

describe("memory, cases, baselines and learning", () => {
  it("persists a diagnostic case and retrieves related observations", async () => {
    const rt = await runtime();
    const created = await rt.tools.invoke(
      "createDiagnosticCase",
      { symptom: "Cabin drone and vibration at highway cruise" },
      { now: Date.now(), actor: "owner" },
    );
    expect(created.ok).toBe(true);
    const related = await rt.diagnostics.retrieveRelatedObservations("highway vibration");
    expect(related.length).toBeGreaterThan(0);
    const cases = await rt.diagnostics.listCases();
    expect(cases).toHaveLength(1);
    expect(cases[0]?.hypotheses.every((h) => h.status === "suspected")).toBe(true);
  });

  it("refuses to confirm a hypothesis without evidence", async () => {
    const rt = await runtime();
    const created = await rt.diagnostics.createCase("rough idle");
    await expect(
      rt.diagnostics.updateCase(created.id, {
        hypotheses: [{ id: "h1", cause: "mount", rank: 1, support: [], against: [], status: "confirmed" }],
      }),
    ).rejects.toThrow(/confirmed/);
  });

  it("does not establish a baseline from too few or unhealthy samples", async () => {
    const rt = await runtime();
    const few = await rt.baselines.consider("warm_idle", [700, 710], "rpm", true);
    expect(few.established).toBe(false);
    const unhealthy = await rt.baselines.consider(
      "warm_idle",
      Array.from({ length: MIN_BASELINE_SAMPLES }, () => 1400),
      "rpm",
      false,
    );
    expect(unhealthy.established).toBe(false);
    const healthy = await rt.baselines.consider(
      "warm_idle",
      Array.from({ length: MIN_BASELINE_SAMPLES }, (_, i) => 700 + (i % 3)),
      "rpm",
      true,
    );
    expect(healthy.established).toBe(true);
    const evalOk = await rt.baselines.evaluate("warm_idle", 701);
    expect(evalOk.status).toBe("within_baseline");
  });

  it("saves learning progress", async () => {
    const rt = await runtime();
    const lesson = await rt.tools.invoke("createLearningLesson", { topic: "engine orders" }, { now: Date.now(), actor: "owner" });
    expect(lesson.ok).toBe(true);
    const saved = await rt.tools.invoke(
      "saveLearningProgress",
      { lessonId: "lesson_engine_orders", status: "completed", score: 1 },
      { now: Date.now(), actor: "owner" },
    );
    expect(saved.ok).toBe(true);
  });

  it("exports and deletes local data", async () => {
    const rt = await runtime();
    await rt.tools.invoke("saveMechanicalObservation", { statement: "tick on cold start" }, { now: Date.now(), actor: "owner" });
    const dump = await rt.memory.exportAll();
    expect(JSON.stringify(dump)).toMatch(/tick on cold start/);
    await rt.memory.deleteAllOwnerData();
    const after = await rt.evidence.list();
    expect(after).toHaveLength(0);
    const profile = await rt.memory.getVehicleProfile();
    expect(profile.specifications.engineCode).toBe("LFX");
  });

  it("blocks silent modification of confirmed vehicle information", async () => {
    const rt = await runtime();
    await expect(rt.memory.updateVehicleProfile({ displayName: "changed" }, { ownerEdit: false })).rejects.toThrow(/owner edit/);
  });
});
