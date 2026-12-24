import type { ToolResult } from "../types.ts";
import type { PermissionManager } from "../security/PermissionManager.ts";
import type { AuditLogger } from "../security/AuditLogger.ts";
import { fail, inputBytes, type ToolContext, type ToolDefinition } from "./contracts.ts";

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition<unknown, unknown>>();

  constructor(
    private readonly permissions: PermissionManager,
    private readonly audit: AuditLogger,
  ) {}

  register<I, O>(tool: ToolDefinition<I, O>): void {
    this.tools.set(tool.name, tool as ToolDefinition<unknown, unknown>);
  }

  list(): { name: string; description: string; permission: string; timeoutMs: number }[] {
    return [...this.tools.values()].map((tool) => ({
      name: tool.name,
      description: tool.description,
      permission: tool.permission,
      timeoutMs: tool.timeoutMs,
    }));
  }

  async invoke(name: string, input: unknown, ctx: ToolContext): Promise<ToolResult<unknown>> {
    const tool = this.tools.get(name);
    if (!tool) {
      return fail("NOT_FOUND", `Unknown tool: ${name}`);
    }
    if (inputBytes(input) > tool.maxInputBytes) {
      await this.audit.record({
        actor: ctx.actor,
        action: name,
        target: "tool",
        outcome: "denied",
        details: { reason: "LIMIT_EXCEEDED" },
      });
      return fail("LIMIT_EXCEEDED", `Input exceeds ${tool.maxInputBytes} bytes.`);
    }

    const decision = this.permissions.check(tool.permission);
    if (!decision.allowed) {
      await this.audit.record({
        actor: ctx.actor,
        action: name,
        target: tool.permission,
        outcome: "denied",
        details: { reason: decision.reason },
      });
      return fail(decision.approvalRequired ? "APPROVAL_REQUIRED" : "PERMISSION_DENIED", decision.reason);
    }

    let parsed: unknown;
    try {
      parsed = tool.parse(input);
    } catch (error) {
      return fail("INVALID_INPUT", error instanceof Error ? error.message : "Invalid input.");
    }

    const started = Date.now();
    try {
      const result = await withTimeout(tool.execute(parsed, ctx), tool.timeoutMs);
      await this.audit.record({
        actor: ctx.actor,
        action: name,
        target: "tool",
        outcome: result.ok ? "allowed" : "error",
        details: { durationMs: Date.now() - started, ok: result.ok, code: result.ok ? "OK" : result.error.code },
      });
      return result;
    } catch (error) {
      const timeout = error instanceof Error && error.message === "TOOL_TIMEOUT";
      await this.audit.record({
        actor: ctx.actor,
        action: name,
        target: "tool",
        outcome: "error",
        details: { timeout, message: error instanceof Error ? error.message : "error" },
      });
      return fail(timeout ? "TIMEOUT" : "INTERNAL", timeout ? `${name} timed out after ${tool.timeoutMs} ms.` : "Tool execution failed.");
    }
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("TOOL_TIMEOUT")), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
