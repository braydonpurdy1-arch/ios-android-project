import type { DiagnosticCase, DiagnosticHypothesis, EvidenceItem, VehicleProfile } from "../types.ts";
import { SCHEMA_VERSION } from "../types.ts";
import { createId, nowUtc } from "../ids.ts";
import type { RecordStore } from "../memory/store.ts";
import type { EvidenceManager } from "../evidence/EvidenceManager.ts";

const SAFETY_PATTERNS: { pattern: RegExp; note: string }[] = [
  { pattern: /brake|pedal.*(soft|sink)|no brake/i, note: "Possible braking defect. Stop using the vehicle until inspected." },
  { pattern: /steer.*(lock|heavy|no assist)|loss of steering/i, note: "Possible steering defect. Do not continue driving." },
  { pattern: /fuel smell|petrol leak|smoke|fire/i, note: "Possible fuel or fire hazard. Stop the engine in a safe place." },
  { pattern: /overheat|temperature.*(red|high)|coolant.*(boil|dump)/i, note: "Possible overheating. Stop and allow the engine to cool before inspection." },
  { pattern: /oil pressure|oil light/i, note: "Possible lubrication failure. Shut down rather than continue running." },
  { pattern: /wheel.*(loose|wobble)|tyre blow/i, note: "Possible wheel or tyre hazard." },
];

export class DiagnosticReasoningEngine {
  constructor(
    private readonly store: RecordStore,
    private readonly evidence: EvidenceManager,
  ) {}

  assessSafety(symptom: string): { safetyCritical: boolean; notes: string[] } {
    const notes = SAFETY_PATTERNS.filter((item) => item.pattern.test(symptom)).map((item) => item.note);
    return { safetyCritical: notes.length > 0, notes };
  }

  async createCase(symptom: string, title?: string): Promise<DiagnosticCase> {
    const safety = this.assessSafety(symptom);
    const diagnosticCase: DiagnosticCase = {
      schemaVersion: SCHEMA_VERSION,
      id: createId("case"),
      title: title ?? symptom.slice(0, 80),
      symptom,
      safetyCritical: safety.safetyCritical,
      safetyNotes: safety.notes,
      status: "open",
      facts: [],
      hypotheses: [],
      tests: [],
      conclusion: null,
      repairOutcome: null,
      createdAtUtc: nowUtc(),
      updatedAtUtc: nowUtc(),
    };
    await this.store.put("cases", diagnosticCase);
    const observation = await this.evidence.add({
      kind: "user_observation",
      statement: symptom,
      source: "owner_report",
      caseId: diagnosticCase.id,
    });
    diagnosticCase.facts.push(observation);
    await this.store.put("cases", diagnosticCase);
    return diagnosticCase;
  }

  async updateCase(id: string, patch: Partial<DiagnosticCase>): Promise<DiagnosticCase> {
    const current = await this.store.get<DiagnosticCase>("cases", id);
    if (!current) throw new Error("Diagnostic case not found.");
    if (patch.hypotheses) {
      for (const hypothesis of patch.hypotheses) {
        if (hypothesis.status === "confirmed" && hypothesis.support.length === 0) {
          throw new Error("A hypothesis cannot be marked confirmed without supporting evidence.");
        }
      }
    }
    const next = { ...current, ...patch, id, updatedAtUtc: nowUtc() };
    await this.store.put("cases", next);
    return next;
  }

  async getCase(id: string): Promise<DiagnosticCase | undefined> {
    return this.store.get<DiagnosticCase>("cases", id);
  }

  async listCases(): Promise<DiagnosticCase[]> {
    const cases = await this.store.list<DiagnosticCase>("cases");
    return cases.sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc));
  }

  proposeHypotheses(symptom: string, profile: VehicleProfile): DiagnosticHypothesis[] {
    const text = symptom.toLowerCase();
    const hypotheses: DiagnosticHypothesis[] = [];
    const add = (cause: string, support: string[]) => {
      hypotheses.push({
        id: createId("hyp"),
        cause,
        rank: hypotheses.length + 1,
        support,
        against: ["No confirming measurement is available yet."],
        status: "suspected",
      });
    };

    if (/vibrat|shake|drone|boom|nvh|noise/.test(text)) {
      add("Engine-speed-related vibration (mounts, misfire, accessory, exhaust resonance) — unconfirmed", [
        "Symptom language mentions vibration or noise.",
      ]);
      add("Road-speed-related vibration (tyre, wheel, driveline) — unconfirmed", [
        "Road-speed sources remain possible until RPM and speed correlation is measured.",
      ]);
    }
    if (/shift|flare|slip|engage|clunk|gear|transmission|converter/.test(text)) {
      add("Transmission hydraulic, clutch or converter concern — unconfirmed", [
        `Transmission family is recorded as ${profile.specifications.transmissionFamily}.`,
      ]);
      add("Engine torque or mount disturbance perceived as a shift complaint — unconfirmed", [
        "Powertrain symptoms can be misattributed without RPM and speed traces.",
      ]);
    }
    if (/voltage|battery|alternator|charging|electrical|start/.test(text)) {
      add("Charging-system or battery condition — unconfirmed", ["Electrical symptom language was reported."]);
      add("Ground or cable voltage-drop issue — unconfirmed", ["Voltage drop must be measured, not assumed."]);
    }
    if (/misfire|rough idle|hesitat|power loss/.test(text)) {
      add("Combustion, ignition, fuel or air-metering disturbance — unconfirmed", [
        "LFX direct-injection and VVT behaviour requires measurements before any cause is confirmed.",
      ]);
    }
    if (hypotheses.length === 0) {
      add("Cause not yet classified — insufficient symptom detail", ["The reported symptom is stored without a diagnosis."]);
    }
    return hypotheses.map((h, index) => ({ ...h, rank: index + 1 }));
  }

  recommendTests(symptom: string, safetyCritical: boolean): { description: string; safetyNotes: string }[] {
    if (safetyCritical) {
      return [
        {
          description: "Do not continue diagnostic driving. Arrange a safe inspection.",
          safetyNotes: "Safety-critical language was detected in the symptom report.",
        },
      ];
    }
    const tests = [
      {
        description: "Record the operating condition: cold/warm, stationary/moving, RPM if known, accessories on/off.",
        safetyNotes: "Passenger or parked recording only. Do not operate a phone while driving.",
      },
    ];
    if (/vibrat|noise|nvh|drone/.test(symptom.toLowerCase())) {
      tests.push({
        description: "Capture a microphone or accelerometer sample at a steady condition, then repeat at a different RPM or speed if it is safe and lawful to do so with an observer.",
        safetyNotes: "Do not identify a failed part from frequency alone.",
      });
    }
    if (/voltage|battery|charging|electrical/.test(symptom.toLowerCase())) {
      tests.push({
        description: "Measure battery voltage engine-off and charging voltage engine-running with a meter. Record both numbers.",
        safetyNotes: "Keep hands, clothing and meter leads clear of belts and fans.",
      });
    }
    if (/shift|flare|transmission/.test(symptom.toLowerCase())) {
      tests.push({
        description: "If a verified source later provides engine RPM and turbine or output speed, calculate slip or ratio. Until then, treat transmission involvement as unconfirmed.",
        safetyNotes: "No CAN transmission, adaptation reset or actuator test is authorised.",
      });
    }
    return tests;
  }

  async retrieveRelatedObservations(symptom: string): Promise<EvidenceItem[]> {
    const tokens = symptom
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 3);
    const all = await this.evidence.list();
    return all.filter((item) => tokens.some((token) => item.statement.toLowerCase().includes(token))).slice(0, 12);
  }

  formatProtocolReport(input: {
    symptom: string;
    safety: { safetyCritical: boolean; notes: string[] };
    related: EvidenceItem[];
    measurementsAvailable: string[];
    missing: string[];
    hypotheses: DiagnosticHypothesis[];
    tests: { description: string; safetyNotes: string }[];
  }): string {
    const lines = [
      "Diagnostic protocol",
      `1. Symptom: ${input.symptom}`,
      `2. Safety-critical: ${input.safety.safetyCritical ? "yes" : "no"}`,
      ...input.safety.notes.map((n) => `   - ${n}`),
      "3. Vehicle information retrieved from the local profile.",
      `4. Measurements available: ${input.measurementsAvailable.join(", ") || "none"}`,
      "5. Measurement quality: unavailable or stale signals are not treated as live values.",
      "6-8. Hypotheses ranked as suspected only:",
      ...input.hypotheses.map((h) => `   ${h.rank}. ${h.cause}`),
      "9. Recommended verification tests:",
      ...input.tests.map((t) => `   - ${t.description} (${t.safetyNotes})`),
      `Related previous observations: ${input.related.length}`,
      `Missing evidence: ${input.missing.join(", ") || "none listed"}`,
      "No failure is declared as confirmed from this pass.",
    ];
    return lines.join("\n");
  }
}
