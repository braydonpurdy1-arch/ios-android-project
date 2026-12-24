import type { NovaRuntime } from "../runtime/NovaRuntime.ts";
import type { DeviceCapabilities, LearningProgress, SpectrumResult } from "../types.ts";
import { SCHEMA_VERSION } from "../types.ts";
import {
  asObject,
  fail,
  ok,
  optionalNumber,
  optionalString,
  requiredNumber,
  requiredString,
  unavailable,
} from "./contracts.ts";
import { calculateEngineOrder, calculateGearRatio, calculateTorqueConverterSlipPercent, calculateVoltageDrop } from "../engines/calculations.ts";
import { nowUtc } from "../ids.ts";
import { lessonById, lessonForQuery, BUILTIN_LESSONS } from "../education/lessons.ts";
import { magnitudeSpectrum } from "../../nvh/fft.ts";
import type { DiagnosticCase } from "../types.ts";

type RuntimeCore = Omit<NovaRuntime, "orchestrator">;

const localProvenance = {
  sourceId: "nova-local",
  verification: "user_supplied" as const,
  observedAtUtc: nowUtc(),
  monotonicMs: 0,
  quality: "good" as const,
};

export function registerTools(runtime: RuntimeCore): void {
  const { tools } = runtime;

  tools.register({
    name: "getVehicleProfile",
    description: "Read the local vehicle profile.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => ok(await runtime.memory.getVehicleProfile(), { ...localProvenance, sourceId: "indexed-memory" }),
  });

  tools.register({
    name: "getAvailableSensors",
    description: "List sensor availability from the vehicle profile and current bus.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => {
      const profile = await runtime.memory.getVehicleProfile();
      const snapshot = runtime.sensors.snapshot();
      return ok(
        {
          profile: profile.sensorAvailability,
          live: snapshot.map((s) => ({
            signalId: s.signalId,
            verification: s.provenance.verification,
            value: s.provenance.verification === "unavailable" || s.provenance.verification === "stale" ? null : s.value,
          })),
        },
        { ...localProvenance, sourceId: "sensor-bus" },
      );
    },
  });

  tools.register({
    name: "getTelemetrySnapshot",
    description: "Return the current telemetry snapshot with freshness and provenance. Missing signals stay unavailable.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => {
      const snapshot = runtime.sensors.snapshot();
      const anyPresent = snapshot.some((s) => s.provenance.verification !== "unavailable");
      if (!anyPresent) {
        return unavailable("telemetry", "No telemetry samples are available.", [
          "A verified passive source, owner-imported recording, or explicitly labelled non-live sample",
        ]);
      }
      return ok(snapshot, { ...localProvenance, sourceId: "sensor-bus", verification: "imported_recording" });
    },
  });

  tools.register({
    name: "getTelemetryHistory",
    description: "Return stored history for one signal.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return { signalId: requiredString(obj.signalId, "signalId", 64), limit: optionalNumber(obj.limit, "limit") ?? 100 };
    },
    execute: async (input) => {
      if (input.limit < 1 || input.limit > 500) return fail("INVALID_INPUT", "limit must be between 1 and 500.");
      const history = runtime.sensors.historyFor(input.signalId, input.limit);
      if (history.length === 0) {
        return unavailable("telemetry_history", `No history is stored for ${input.signalId}.`, ["Ingested samples for that signal"]);
      }
      return ok(history, { ...localProvenance, sourceId: "sensor-bus" });
    },
  });

  tools.register({
    name: "getDiagnosticTroubleCodes",
    description: "Return stored DTCs. Never invents codes.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => {
      const codes = runtime.sensors.getDtcs();
      if (codes.length === 0) {
        return unavailable("dtc", "No diagnostic trouble codes are stored. Nova will not invent DTCs.", [
          "Owner-recorded or imported DTC report from a verified reader",
        ]);
      }
      return ok(codes, { ...localProvenance, sourceId: "dtc-store", verification: "user_supplied" });
    },
  });

  tools.register({
    name: "getAcousticSpectrum",
    description: "Return the latest acoustic spectrum from a real capture or imported recording.",
    permission: "read_local",
    timeoutMs: 3000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => spectrumOrUnavailable(runtime.sensors.acoustic, "acoustic_spectrum"),
  });

  tools.register({
    name: "getVibrationSpectrum",
    description: "Return the latest vibration spectrum from a real capture or imported recording.",
    permission: "read_local",
    timeoutMs: 3000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => spectrumOrUnavailable(runtime.sensors.vibration, "vibration_spectrum"),
  });

  tools.register({
    name: "getDominantFrequencies",
    description: "Return dominant frequencies from the latest available spectrum.",
    permission: "read_local",
    timeoutMs: 3000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      const kind = optionalString(obj.kind, "kind", 16) ?? "acoustic";
      if (kind !== "acoustic" && kind !== "vibration") throw new Error("kind must be acoustic or vibration.");
      return { kind, count: optionalNumber(obj.count, "count") ?? 5 };
    },
    execute: async (input) => {
      const spectrum = input.kind === "vibration" ? runtime.sensors.vibration : runtime.sensors.acoustic;
      if (!spectrum) {
        return unavailable("dominant_frequencies", `No ${input.kind} spectrum is available.`, ["A completed NVH capture"]);
      }
      return ok(runtime.nvh.dominant(spectrum, input.count), spectrum.provenance);
    },
  });

  tools.register({
    name: "calculateEngineOrders",
    description: "Calculate engine orders from frequency and RPM. RPM must be supplied or present as a non-unavailable sample.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return { frequencyHz: requiredNumber(obj.frequencyHz, "frequencyHz"), rpm: optionalNumber(obj.rpm, "rpm") };
    },
    execute: async (input) => {
      const rpmSample = runtime.sensors.read("engine_rpm");
      const rpm = input.rpm ?? (rpmSample.provenance.verification === "unavailable" || rpmSample.provenance.verification === "stale" ? undefined : rpmSample.value ?? undefined);
      if (rpm === undefined) {
        return unavailable("engine_orders", "Engine RPM is unavailable, so orders cannot be calculated.", ["Measured RPM"]);
      }
      const order = calculateEngineOrder(input.frequencyHz, rpm);
      return ok(
        { frequencyHz: input.frequencyHz, rpm, order, note: "Order correlation is not a component diagnosis." },
        { ...localProvenance, sourceId: "calculation", verification: "user_supplied" },
      );
    },
  });

  tools.register({
    name: "calculateGearRatio",
    description: "Calculate ratio from measured input and output speeds.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return {
        inputRpm: optionalNumber(obj.inputRpm, "inputRpm"),
        outputRpm: optionalNumber(obj.outputRpm, "outputRpm"),
      };
    },
    execute: async (input) => {
      const inputRpm = input.inputRpm ?? usable(runtime.sensors.read("turbine_rpm"));
      const outputRpm = input.outputRpm ?? usable(runtime.sensors.read("output_rpm"));
      if (inputRpm === undefined || outputRpm === undefined) {
        return unavailable("gear_ratio", "Measured input and output speeds are required. Family ratio tables are not used as vehicle facts.", [
          "Turbine or input RPM",
          "Output RPM",
        ]);
      }
      return ok(
        { inputRpm, outputRpm, ratio: calculateGearRatio(inputRpm, outputRpm) },
        { ...localProvenance, sourceId: "calculation" },
      );
    },
  });

  tools.register({
    name: "calculateTorqueConverterSlip",
    description: "Calculate converter slip from engine and turbine RPM.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return {
        engineRpm: optionalNumber(obj.engineRpm, "engineRpm"),
        turbineRpm: optionalNumber(obj.turbineRpm, "turbineRpm"),
      };
    },
    execute: async (input) => {
      const engineRpm = input.engineRpm ?? usable(runtime.sensors.read("engine_rpm"));
      const turbineRpm = input.turbineRpm ?? usable(runtime.sensors.read("turbine_rpm"));
      if (engineRpm === undefined || turbineRpm === undefined) {
        return unavailable("converter_slip", "Engine RPM and turbine RPM are required. Slip is not estimated from vehicle speed.", [
          "Engine RPM",
          "Turbine RPM",
        ]);
      }
      return ok(
        { engineRpm, turbineRpm, slipPercent: calculateTorqueConverterSlipPercent(engineRpm, turbineRpm) },
        { ...localProvenance, sourceId: "calculation" },
      );
    },
  });

  tools.register({
    name: "calculateVoltageDrop",
    description: "Calculate voltage drop from two measured voltages.",
    permission: "read_local",
    timeoutMs: 1000,
    maxInputBytes: 1024,
    parse: (input) => {
      const obj = asObject(input);
      return { sourceVolts: requiredNumber(obj.sourceVolts, "sourceVolts"), loadVolts: requiredNumber(obj.loadVolts, "loadVolts") };
    },
    execute: async (input) =>
      ok(
        { ...input, dropVolts: calculateVoltageDrop(input.sourceVolts, input.loadVolts) },
        { ...localProvenance, sourceId: "calculation" },
      ),
  });

  tools.register({
    name: "compareDiagnosticSessions",
    description: "Compare two stored diagnostic cases or NVH spectra.",
    permission: "read_local",
    timeoutMs: 3000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return { leftId: requiredString(obj.leftId, "leftId", 80), rightId: requiredString(obj.rightId, "rightId", 80) };
    },
    execute: async (input) => {
      const left = await runtime.diagnostics.getCase(input.leftId);
      const right = await runtime.diagnostics.getCase(input.rightId);
      if (!left || !right) return fail("NOT_FOUND", "Both diagnostic sessions must exist.");
      return ok(
        {
          left: { id: left.id, symptom: left.symptom, status: left.status, hypotheses: left.hypotheses.map((h) => h.cause) },
          right: { id: right.id, symptom: right.symptom, status: right.status, hypotheses: right.hypotheses.map((h) => h.cause) },
        },
        { ...localProvenance, sourceId: "cases" },
      );
    },
  });

  tools.register({
    name: "analyseVehicleBaseline",
    description: "Evaluate a value against an established baseline or report insufficient samples.",
    permission: "read_local",
    timeoutMs: 3000,
    maxInputBytes: 4096,
    parse: (input) => {
      const obj = asObject(input);
      return {
        kind: requiredString(obj.kind, "kind", 64),
        value: optionalNumber(obj.value, "value"),
        samples: Array.isArray(obj.samples) ? obj.samples.map((v, i) => requiredNumber(v, `samples[${i}]`)) : undefined,
        unit: optionalString(obj.unit, "unit", 16) ?? "",
        healthyCandidate: obj.healthyCandidate === true,
      };
    },
    execute: async (input) => {
      const kind = input.kind as Parameters<typeof runtime.baselines.consider>[0];
      if (input.samples) {
        const considered = await runtime.baselines.consider(kind, input.samples, input.unit, input.healthyCandidate);
        return ok(considered, { ...localProvenance, sourceId: "baseline-engine" });
      }
      if (input.value === undefined) return fail("INVALID_INPUT", "Provide samples to establish a baseline or a value to evaluate.");
      return ok(await runtime.baselines.evaluate(kind, input.value), { ...localProvenance, sourceId: "baseline-engine" });
    },
  });

  tools.register({
    name: "createDiagnosticCase",
    description: "Open a diagnostic case from a reported symptom.",
    permission: "write_local",
    timeoutMs: 3000,
    maxInputBytes: 8000,
    parse: (input) => {
      const obj = asObject(input);
      return { symptom: requiredString(obj.symptom, "symptom", 4000), title: optionalString(obj.title, "title", 120) };
    },
    execute: async (input) => {
      const created = await runtime.diagnostics.createCase(input.symptom, input.title);
      const profile = await runtime.memory.getVehicleProfile();
      const hypotheses = runtime.diagnostics.proposeHypotheses(input.symptom, profile);
      const tests = runtime.diagnostics.recommendTests(input.symptom, created.safetyCritical).map((t) => ({
        id: `test_${Math.random().toString(16).slice(2)}`,
        description: t.description,
        safetyNotes: t.safetyNotes,
        result: null,
        recordedAtUtc: null,
      }));
      const updated = await runtime.diagnostics.updateCase(created.id, {
        hypotheses,
        tests,
        status: "hypothesising",
      });
      return ok(updated, { ...localProvenance, sourceId: "diagnostic-engine" });
    },
  });

  tools.register({
    name: "updateDiagnosticCase",
    description: "Update a diagnostic case, including test results and conclusion.",
    permission: "write_local",
    timeoutMs: 3000,
    maxInputBytes: 16000,
    parse: (input) => {
      const obj = asObject(input);
      return {
        id: requiredString(obj.id, "id", 80),
        status: optionalString(obj.status, "status", 40) as DiagnosticCase["status"] | undefined,
        conclusion: optionalString(obj.conclusion, "conclusion", 4000),
        repairOutcome: optionalString(obj.repairOutcome, "repairOutcome", 4000),
        testId: optionalString(obj.testId, "testId", 80),
        testResult: optionalString(obj.testResult, "testResult", 4000),
      };
    },
    execute: async (input) => {
      const current = await runtime.diagnostics.getCase(input.id);
      if (!current) return fail("NOT_FOUND", "Diagnostic case not found.");
      const tests = current.tests.map((test) =>
        input.testId && test.id === input.testId
          ? { ...test, result: input.testResult ?? test.result, recordedAtUtc: nowUtc() }
          : test,
      );
      const updated = await runtime.diagnostics.updateCase(input.id, {
        status: input.status ?? current.status,
        conclusion: input.conclusion ?? current.conclusion,
        repairOutcome: input.repairOutcome ?? current.repairOutcome,
        tests,
      });
      return ok(updated, { ...localProvenance, sourceId: "diagnostic-engine" });
    },
  });

  tools.register({
    name: "saveMechanicalObservation",
    description: "Store an owner observation without promoting it to a confirmed fault.",
    permission: "write_local",
    timeoutMs: 2000,
    maxInputBytes: 8000,
    parse: (input) => {
      const obj = asObject(input);
      return { statement: requiredString(obj.statement, "statement", 4000), caseId: optionalString(obj.caseId, "caseId", 80) };
    },
    execute: async (input) => {
      const item = await runtime.evidence.add({
        kind: "user_observation",
        statement: input.statement,
        source: "owner",
        caseId: input.caseId,
      });
      return ok(item, { ...localProvenance, sourceId: "evidence" });
    },
  });

  tools.register({
    name: "retrieveServiceHistory",
    description: "Return stored service history. Empty history is reported honestly.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => {
      const profile = await runtime.memory.getVehicleProfile();
      return ok(profile.serviceHistory, { ...localProvenance, sourceId: "vehicle-profile" }, profile.serviceHistory.length === 0 ? ["No service records have been entered."] : undefined);
    },
  });

  tools.register({
    name: "generateDiagnosticReport",
    description: "Generate a local report from a stored case and evidence.",
    permission: "read_local",
    timeoutMs: 3000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return { caseId: requiredString(obj.caseId, "caseId", 80) };
    },
    execute: async (input) => {
      const diagnosticCase = await runtime.diagnostics.getCase(input.caseId);
      if (!diagnosticCase) return fail("NOT_FOUND", "Diagnostic case not found.");
      const evidence = await runtime.evidence.list(input.caseId);
      const report = [
        `Case: ${diagnosticCase.title}`,
        `Symptom: ${diagnosticCase.symptom}`,
        `Status: ${diagnosticCase.status}`,
        `Safety-critical: ${diagnosticCase.safetyCritical}`,
        `Hypotheses: ${diagnosticCase.hypotheses.map((h) => `${h.rank}. ${h.cause} [${h.status}]`).join("; ") || "none"}`,
        `Conclusion: ${diagnosticCase.conclusion ?? "No conclusion recorded."}`,
        `Evidence items: ${evidence.length}`,
        "Suspected causes are not confirmed failures.",
      ].join("\n");
      return ok({ report, case: diagnosticCase, evidence }, { ...localProvenance, sourceId: "report" });
    },
  });

  tools.register({
    name: "createLearningLesson",
    description: "Create or retrieve a vehicle-specific lesson.",
    permission: "write_local",
    timeoutMs: 2000,
    maxInputBytes: 4000,
    parse: (input) => {
      const obj = asObject(input);
      return { topic: optionalString(obj.topic, "topic", 200) ?? "engine orders", lessonId: optionalString(obj.lessonId, "lessonId", 80) };
    },
    execute: async (input) => {
      const lesson = (input.lessonId ? lessonById(input.lessonId) : undefined) ?? lessonForQuery(input.topic);
      const progress: LearningProgress = {
        schemaVersion: SCHEMA_VERSION,
        lessonId: lesson.id,
        title: lesson.title,
        status: "in_progress",
        score: null,
        attempts: 0,
        updatedAtUtc: nowUtc(),
      };
      const existing = await runtime.memory.raw.get<LearningProgress & { id: string }>("learning", lesson.id);
      if (!existing) await runtime.memory.raw.put("learning", { ...progress, id: lesson.id });
      return ok({ lesson, catalogue: BUILTIN_LESSONS.map((l) => l.id) }, { ...localProvenance, sourceId: "education" });
    },
  });

  tools.register({
    name: "saveLearningProgress",
    description: "Save lesson progress.",
    permission: "write_local",
    timeoutMs: 2000,
    maxInputBytes: 2048,
    parse: (input) => {
      const obj = asObject(input);
      return {
        lessonId: requiredString(obj.lessonId, "lessonId", 80),
        status: requiredString(obj.status, "status", 32) as LearningProgress["status"],
        score: optionalNumber(obj.score, "score") ?? null,
      };
    },
    execute: async (input) => {
      const lesson = lessonById(input.lessonId);
      if (!lesson) return fail("NOT_FOUND", "Unknown lesson.");
      const previous = await runtime.memory.raw.get<LearningProgress & { id: string }>("learning", input.lessonId);
      const record: LearningProgress & { id: string } = {
        id: input.lessonId,
        schemaVersion: SCHEMA_VERSION,
        lessonId: input.lessonId,
        title: lesson.title,
        status: input.status,
        score: input.score,
        attempts: (previous?.attempts ?? 0) + 1,
        updatedAtUtc: nowUtc(),
      };
      await runtime.memory.raw.put("learning", record);
      return ok(record, { ...localProvenance, sourceId: "education" });
    },
  });

  tools.register({
    name: "runApplicationSelfTest",
    description: "Run local self-tests for FFT, calculations, memory and permission denial.",
    permission: "read_local",
    timeoutMs: 8000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async () => {
      const results: { name: string; pass: boolean; detail: string }[] = [];
      const sine = Array.from({ length: 2048 }, (_, i) => Math.sin((2 * Math.PI * 100 * i) / 2048));
      const spectrum = magnitudeSpectrum(sine, 2048, 2048);
      let peak = 0;
      let peakMag = 0;
      for (let i = 1; i < spectrum.magnitudes.length; i += 1) {
        if ((spectrum.magnitudes[i] ?? 0) > peakMag) {
          peakMag = spectrum.magnitudes[i] ?? 0;
          peak = spectrum.frequenciesHz[i] ?? 0;
        }
      }
      results.push({ name: "fft_100hz", pass: Math.abs(peak - 100) < 1.5, detail: `peak=${peak}` });
      results.push({ name: "engine_order", pass: calculateEngineOrder(90, 1800) === 3, detail: "90 Hz at 1800 rpm" });
      results.push({ name: "voltage_drop", pass: calculateVoltageDrop(14.2, 13.7) === 0.5, detail: "14.2-13.7" });
      const profile = await runtime.memory.getVehicleProfile();
      results.push({ name: "vehicle_profile", pass: profile.specifications.engineCode === "LFX", detail: profile.displayName });
      const denied = runtime.permissions.check("vehicle_control");
      results.push({ name: "vehicle_control_denied", pass: denied.allowed === false, detail: denied.allowed ? "unexpected allow" : denied.reason });
      const dtc = runtime.sensors.getDtcs();
      results.push({ name: "no_invented_dtc", pass: dtc.length === 0, detail: "DTC store empty unless owner recorded codes" });
      return ok({ results, passed: results.every((r) => r.pass) }, { ...localProvenance, sourceId: "self-test" });
    },
  });

  tools.register({
    name: "getDeviceCapabilities",
    description: "Report runtime capabilities without claiming unverified hardware.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 1024,
    parse: (input) => asObject(input),
    execute: async (_input, ctx) => {
      const caps: DeviceCapabilities = {
        indexedDb: typeof indexedDB !== "undefined",
        microphone: typeof navigator !== "undefined" && !!navigator.mediaDevices,
        deviceMotion: typeof DeviceMotionEvent !== "undefined",
        speechRecognition: typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window),
        speechSynthesis: typeof speechSynthesis !== "undefined",
        webAudio: typeof AudioContext !== "undefined" || (typeof window !== "undefined" && "webkitAudioContext" in window),
        serviceWorker: typeof navigator !== "undefined" && "serviceWorker" in navigator,
        online: typeof navigator !== "undefined" ? navigator.onLine : true,
        speechProcessing: typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)
          ? "browser_api_locality_unverified"
          : "unavailable",
        localLanguageModel: "not_installed",
      };
      void ctx;
      return ok(caps, { ...localProvenance, sourceId: "device" });
    },
  });

  tools.register({
    name: "requestOwnerApproval",
    description: "Create an owner approval request. Does not grant permission.",
    permission: "read_local",
    timeoutMs: 2000,
    maxInputBytes: 4000,
    parse: (input) => {
      const obj = asObject(input);
      return {
        action: requiredString(obj.action, "action", 64),
        target: requiredString(obj.target, "target", 200),
        reason: requiredString(obj.reason, "reason", 1000),
      };
    },
    execute: async (input) => {
      const approval = await runtime.approvals.request(input.action as never, input.target, input.reason);
      return ok(approval, { ...localProvenance, sourceId: "approvals" });
    },
  });

  tools.register({
    name: "transmitCanFrame",
    description: "Disabled vehicle-bus transmit path.",
    permission: "can_transmit",
    timeoutMs: 500,
    maxInputBytes: 256,
    parse: (input) => asObject(input),
    execute: async () => fail("DENIED_BY_POLICY", "CAN transmission is disabled."),
  });

}

function usable(sample: { value: number | string | null; provenance: { verification: string } }): number | undefined {
  if (sample.provenance.verification === "unavailable" || sample.provenance.verification === "stale") return undefined;
  return typeof sample.value === "number" ? sample.value : undefined;
}

function spectrumOrUnavailable(spectrum: SpectrumResult | null, resource: string) {
  if (!spectrum) {
    return unavailable(resource, "No spectrum has been captured or imported.", ["Microphone/accelerometer capture or imported recording"]);
  }
  return ok(spectrum, spectrum.provenance);
}
