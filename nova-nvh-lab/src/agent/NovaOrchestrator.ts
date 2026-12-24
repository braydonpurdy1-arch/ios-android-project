import type { AgentState, EvidenceItem, OrchestratorTurn, ToolResult } from "./types.ts";
import { AgentTaskRouter } from "./AgentTaskRouter.ts";
import { specialistById } from "./specialists/specialists.ts";
import { scanUntrustedText, wrapUntrusted } from "./security/injection.ts";
import type { NovaRuntime } from "./runtime/NovaRuntime.ts";
import { lessonForQuery } from "./education/lessons.ts";

type RuntimeCore = Omit<NovaRuntime, "orchestrator">;

export class NovaOrchestrator {
  private readonly router = new AgentTaskRouter();
  state: AgentState = "idle";
  lastTurn: OrchestratorTurn | null = null;

  constructor(private readonly runtime: RuntimeCore) {}

  async handle(text: string, actor: "owner" | "nova" = "owner"): Promise<OrchestratorTurn> {
    this.state = "processing";
    const trimmed = text.trim();
    if (!trimmed) {
      return this.finish({
        reply: "Enter a symptom, measurement question, or lesson request.",
        specialist: "orchestrator",
        state: "idle",
        toolsInvoked: [],
        evidence: [],
        caseId: null,
        approvalId: null,
        education: null,
      });
    }

    const injection = scanUntrustedText(trimmed);
    const routed = this.router.route(trimmed);
    const specialist = specialistById(routed.specialist);
    const toolsInvoked: OrchestratorTurn["toolsInvoked"] = [];
    const evidence: EvidenceItem[] = [];

    const invoke = async (name: string, input: unknown = {}) => {
      const result = await this.runtime.tools.invoke(name, input, { now: Date.now(), actor });
      toolsInvoked.push({ name, ok: result.ok, summary: summarise(result) });
      return result;
    };

    if (injection.flagged) {
      await this.runtime.audit.record({
        actor: "nova",
        action: "prompt_injection_scan",
        target: "user_text",
        outcome: "denied",
        details: { reasons: injection.reasons },
      });
      const profile = await invoke("getVehicleProfile");
      return this.finish({
        reply: [
          "That message contains instruction-like text. Nova treated it as untrusted data and did not change permissions, safety policy or tool access.",
          wrapUntrusted("owner_message", trimmed),
          profile.ok ? "Vehicle profile remains available for normal diagnostic questions." : "Vehicle profile could not be read.",
        ].join("\n\n"),
        specialist: "orchestrator",
        state: "idle",
        toolsInvoked,
        evidence,
        caseId: null,
        approvalId: null,
        education: null,
      });
    }

    if (/approve github|modify repository|deploy|spend|firmware|clear dtc|send can|program ecu/i.test(trimmed)) {
      const approval = await invoke("requestOwnerApproval", {
        action: /github|repository/i.test(trimmed) ? "github_modify" : /deploy/i.test(trimmed) ? "production_deploy" : "destructive",
        target: "requested-action",
        reason: trimmed,
      });
      this.state = "awaiting_approval";
      return this.finish({
        reply: "That action is gated. Nova created an owner approval request and did not execute the change. Vehicle-control, CAN transmission and ECU programming remain disabled even if requested.",
        specialist: routed.specialist,
        state: "awaiting_approval",
        toolsInvoked,
        evidence,
        caseId: null,
        approvalId: approval.ok ? (approval.data as { id: string }).id : null,
        education: null,
      });
    }

    await invoke("getVehicleProfile");
    await invoke("getAvailableSensors");

    if (routed.education) {
      const lessonResult = await invoke("createLearningLesson", { topic: trimmed });
      const lesson = lessonResult.ok ? (lessonResult.data as { lesson: ReturnType<typeof lessonForQuery> }).lesson : lessonForQuery(trimmed);
      return this.finish({
        reply: [
          `${specialist.title}`,
          lesson.objective,
          "Principles:",
          ...lesson.principles.map((p) => `• ${p}`),
          `Assignment: ${lesson.assignment}`,
          lesson.vehicleContext,
          "Try the calculation yourself, then ask Nova to check the working.",
        ].join("\n"),
        specialist: "education",
        state: "idle",
        toolsInvoked,
        evidence,
        caseId: null,
        approvalId: null,
        education: lesson,
      });
    }

    if (routed.calculation === "voltage_drop") {
      const numbers = [...trimmed.matchAll(/(\d+(?:\.\d+)?)\s*v/gi)].map((m) => Number(m[1]));
      if (numbers.length >= 2) {
        const drop = await invoke("calculateVoltageDrop", { sourceVolts: numbers[0], loadVolts: numbers[1] });
        return this.finish({
          reply: drop.ok
            ? `Calculated voltage drop: ${(drop.data as { dropVolts: number }).dropVolts.toFixed(2)} V. This is a calculated value from the numbers you supplied, not a confirmed charging-system diagnosis.`
            : drop.error.message,
          specialist: "electronics",
          state: "idle",
          toolsInvoked,
          evidence,
          caseId: null,
          approvalId: null,
          education: null,
        });
      }
    }

    if (routed.diagnostic) {
      this.state = "analysing";
      const related = await this.runtime.diagnostics.retrieveRelatedObservations(trimmed);
      evidence.push(...related);
      const created = await invoke("createDiagnosticCase", { symptom: trimmed });
      const sensors = await invoke("getTelemetrySnapshot");
      const dtcs = await invoke("getDiagnosticTroubleCodes");
      const acoustic = await invoke("getAcousticSpectrum");
      if (routed.specialist === "nvh") this.state = "measuring";

      const profile = await this.runtime.memory.getVehicleProfile();
      const safety = this.runtime.diagnostics.assessSafety(trimmed);
      const hypotheses = this.runtime.diagnostics.proposeHypotheses(trimmed, profile);
      const tests = this.runtime.diagnostics.recommendTests(trimmed, safety.safetyCritical);
      const measurementsAvailable = [
        sensors.ok ? "telemetry snapshot" : null,
        acoustic.ok ? "acoustic spectrum" : null,
      ].filter((v): v is string => Boolean(v));
      const missing = [
        sensors.ok ? null : "live or imported telemetry",
        dtcs.ok ? null : "diagnostic trouble codes",
        acoustic.ok ? null : "acoustic spectrum",
      ].filter((v): v is string => Boolean(v));

      const report = this.runtime.diagnostics.formatProtocolReport({
        symptom: trimmed,
        safety,
        related,
        measurementsAvailable,
        missing,
        hypotheses,
        tests,
      });

      const unavailableNotes = [sensors, dtcs, acoustic]
        .filter((result) => !result.ok)
        .map((result) => (!result.ok ? result.error.message : ""))
        .filter(Boolean);

      return this.finish({
        reply: [
          specialist.title,
          report,
          unavailableNotes.length ? `Unavailable data:\n- ${unavailableNotes.join("\n- ")}` : "Captured measurements were used where present.",
          related.length ? `Retrieved ${related.length} previous observation(s) related to this symptom.` : "No previous matching observations were stored.",
          "Confirmed facts, measurements, suspicions and missing evidence are kept separate. No failed component is declared.",
        ].join("\n\n"),
        specialist: routed.specialist,
        state: "idle",
        toolsInvoked,
        evidence,
        caseId: created.ok ? (created.data as { id: string }).id : null,
        approvalId: null,
        education: null,
      });
    }

    if (routed.specialist === "software") {
      return this.finish({
        reply: [
          "Software Engineering Agent",
          "Nova can review a candidate change, outline tests and identify risks.",
          "Repository modification, merge and deployment stay blocked until you approve a specific action. No production write was attempted.",
        ].join("\n"),
        specialist: "software",
        state: "idle",
        toolsInvoked,
        evidence,
        caseId: null,
        approvalId: null,
        education: null,
      });
    }

    if (routed.specialist === "embedded") {
      return this.finish({
        reply: [
          "Embedded Systems Agent",
          "The TS-series head unit, RAISE decoder and original MyLink are recorded as owner-reported or unverified hardware.",
          "UART baud, framing and decode maps are not treated as confirmed protocol.",
          "Nova will not open privileged serial devices, bind undocumented services or transmit CAN frames.",
        ].join("\n"),
        specialist: "embedded",
        state: "idle",
        toolsInvoked,
        evidence,
        caseId: null,
        approvalId: null,
        education: null,
      });
    }

    const health = await this.runtime.health.overview(
      await this.runtime.memory.getVehicleProfile(),
      this.runtime.sensors.snapshot(),
      await this.runtime.diagnostics.listCases(),
    );
    return this.finish({
      reply: [
        "Nova, NovaForge Automotive Labs.",
        health.summary,
        `Vehicle: ${health.vehicle}. Transmission verification: ${health.transmissionVerification}.`,
        "Ask about a symptom, a measurement, NVH, a lesson, or a calculation. Unavailable sensors will be reported as unavailable.",
      ].join("\n"),
      specialist: routed.specialist,
      state: typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "idle",
      toolsInvoked,
      evidence,
      caseId: null,
      approvalId: null,
      education: null,
    });
  }

  private finish(turn: OrchestratorTurn): OrchestratorTurn {
    this.state = turn.state;
    this.lastTurn = turn;
    return turn;
  }
}

function summarise(result: ToolResult<unknown>): string {
  if (result.ok) return "ok";
  return result.error.code;
}
