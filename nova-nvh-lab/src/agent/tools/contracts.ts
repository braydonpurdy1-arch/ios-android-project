import type { PermissionClass, ToolResult } from "../types.ts";

export interface ToolContext {
  now: number;
  actor: "owner" | "nova";
}

export interface ToolDefinition<I, O> {
  name: string;
  description: string;
  permission: PermissionClass;
  timeoutMs: number;
  maxInputBytes: number;
  parse: (input: unknown) => I;
  execute: (input: I, ctx: ToolContext) => Promise<ToolResult<O>>;
}

export function fail<T>(
  code: import("../types.ts").ToolErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ToolResult<T> {
  return { ok: false, error: { code, message, details } };
}

export function unavailable<T>(resource: string, reason: string, requiredEvidence: string[]): ToolResult<T> {
  return {
    ok: false,
    error: { code: "UNAVAILABLE", message: reason },
    unavailable: { resource, reason, requiredEvidence },
  };
}

export function ok<T>(data: T, provenance: import("../types.ts").Provenance, warnings?: string[]): ToolResult<T> {
  return { ok: true, data, provenance, warnings };
}

export function asObject(input: unknown): Record<string, unknown> {
  if (input === undefined || input === null) return {};
  if (typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Input must be an object.");
  }
  return input as Record<string, unknown>;
}

export function optionalString(value: unknown, field: string, max = 4000): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error(`${field} must be a string.`);
  if (value.length > max) throw new Error(`${field} exceeds ${max} characters.`);
  return value;
}

export function requiredString(value: unknown, field: string, max = 4000): string {
  const parsed = optionalString(value, field, max);
  if (!parsed) throw new Error(`${field} is required.`);
  return parsed;
}

export function optionalNumber(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${field} must be a finite number.`);
  return value;
}

export function requiredNumber(value: unknown, field: string): number {
  const parsed = optionalNumber(value, field);
  if (parsed === undefined) throw new Error(`${field} is required.`);
  return parsed;
}

export function inputBytes(input: unknown): number {
  return new TextEncoder().encode(JSON.stringify(input ?? {})).length;
}
