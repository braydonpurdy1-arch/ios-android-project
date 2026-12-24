import { InMemoryStore } from "../src/agent/memory/store.ts";
import { createNovaRuntime, type NovaRuntime } from "../src/agent/runtime/NovaRuntime.ts";

export async function runtime(): Promise<NovaRuntime> {
  return createNovaRuntime(new InMemoryStore());
}
