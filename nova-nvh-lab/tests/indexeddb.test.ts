import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { IndexedDbStore } from "../src/agent/memory/indexedDb.ts";
import { createNovaRuntime } from "../src/agent/runtime/NovaRuntime.ts";

describe("IndexedDB persistence", () => {
  it("survives a new runtime against the same database", async () => {
    const first = await createNovaRuntime(new IndexedDbStore());
    await first.tools.invoke(
      "saveMechanicalObservation",
      { statement: "rattle over expansion joints" },
      { now: Date.now(), actor: "owner" },
    );
    const second = await createNovaRuntime(new IndexedDbStore());
    const evidence = await second.evidence.list();
    expect(evidence.some((item) => item.statement.includes("expansion joints"))).toBe(true);
  });
});
