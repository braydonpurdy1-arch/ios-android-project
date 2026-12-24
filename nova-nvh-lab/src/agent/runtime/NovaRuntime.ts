import { ApprovalManager } from "../security/ApprovalManager.ts";
import { AuditLogger } from "../security/AuditLogger.ts";
import { PermissionManager } from "../security/PermissionManager.ts";
import { EvidenceManager } from "../evidence/EvidenceManager.ts";
import { LocalMemoryManager } from "../memory/LocalMemoryManager.ts";
import type { RecordStore } from "../memory/store.ts";
import { DiagnosticReasoningEngine } from "../engines/DiagnosticReasoningEngine.ts";
import { BaselineEngine } from "../engines/BaselineEngine.ts";
import { VehicleHealthEngine } from "../engines/VehicleHealthEngine.ts";
import { TaskManager } from "../tasks/TaskManager.ts";
import { ToolRegistry } from "../tools/ToolRegistry.ts";
import { SensorBus } from "./SensorBus.ts";
import { NvhAnalysisEngine } from "../../nvh/NvhAnalysisEngine.ts";
import { createDefaultModelRouter, type ModelRouter } from "../models/ModelProvider.ts";
import { SecureSyncAdapter } from "../sync/SecureSyncAdapter.ts";
import { registerTools } from "../tools/registerTools.ts";
import { NovaOrchestrator } from "../NovaOrchestrator.ts";

export interface NovaRuntime {
  memory: LocalMemoryManager;
  permissions: PermissionManager;
  approvals: ApprovalManager;
  audit: AuditLogger;
  evidence: EvidenceManager;
  diagnostics: DiagnosticReasoningEngine;
  baselines: BaselineEngine;
  health: VehicleHealthEngine;
  tasks: TaskManager;
  tools: ToolRegistry;
  sensors: SensorBus;
  nvh: NvhAnalysisEngine;
  models: ModelRouter;
  sync: SecureSyncAdapter;
  orchestrator: NovaOrchestrator;
}

export async function createNovaRuntime(store: RecordStore): Promise<NovaRuntime> {
  const memory = new LocalMemoryManager(store);
  await memory.initialise();
  const permissions = new PermissionManager();
  const approvals = new ApprovalManager(store);
  const audit = new AuditLogger(store);
  const evidence = new EvidenceManager(store);
  const diagnostics = new DiagnosticReasoningEngine(store, evidence);
  const baselines = new BaselineEngine(store);
  const health = new VehicleHealthEngine(baselines);
  const tasks = new TaskManager(store);
  const tools = new ToolRegistry(permissions, audit);
  const sensors = new SensorBus();
  const nvh = new NvhAnalysisEngine();
  const models = createDefaultModelRouter();
  const sync = new SecureSyncAdapter();

  const runtime: Omit<NovaRuntime, "orchestrator"> = {
    memory,
    permissions,
    approvals,
    audit,
    evidence,
    diagnostics,
    baselines,
    health,
    tasks,
    tools,
    sensors,
    nvh,
    models,
    sync,
  };

  registerTools(runtime);
  const orchestrator = new NovaOrchestrator(runtime);
  return { ...runtime, orchestrator };
}
