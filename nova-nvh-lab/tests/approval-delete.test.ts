import { describe, expect, it } from "vitest";
import { runtime } from "./helpers.ts";

describe("delete approval gate", () => {
  it("does not treat a pending delete approval as granted permission", async () => {
    const rt = await runtime();
    const approval = await rt.approvals.request("delete_local", "all-local-data", "test");
    expect(rt.permissions.check("delete_local").allowed).toBe(false);
    const consumed = await rt.approvals.consumeApproved(approval.id, "delete_local", "all-local-data");
    expect(consumed).toBe(false);
    const evidence = await rt.evidence.list();
    expect(evidence).toHaveLength(0);
  });

  it("consumes an approved delete request only for the matching target", async () => {
    const rt = await runtime();
    const approval = await rt.approvals.request("delete_local", "all-local-data", "test");
    await rt.approvals.decide(approval.id, true);
    expect(await rt.approvals.consumeApproved(approval.id, "delete_local", "other-target")).toBe(false);
    expect(await rt.approvals.consumeApproved(approval.id, "delete_local", "all-local-data")).toBe(true);
  });
});
