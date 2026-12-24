export const SCHEMA_VERSION = 1;

export type EvidenceKind =
  | "confirmed_fact"
  | "verified_measurement"
  | "user_observation"
  | "calculated_value"
  | "suspected_cause"
  | "missing_evidence"
  | "unverified_assumption"
  | "recommended_action";

export type SampleQuality = "good" | "degraded" | "invalid" | "unknown";
export type VerificationStatus =
  | "unavailable"
  | "simulated"
  | "stale"
  | "user_supplied"
  | "imported_recording"
  | "browser_sensor"
  | "verified_live";

export type AgentState =
  | "idle"
  | "listening"
  | "processing"
  | "analysing"
  | "measuring"
  | "speaking"
  | "awaiting_approval"
  | "offline"
  | "error";

export type SpecialistId =
  | "mechanical"
  | "transmission"
  | "nvh"
  | "electronics"
  | "embedded"
  | "software"
  | "education"
  | "orchestrator";

export type PermissionClass =
  | "read_local"
  | "write_local"
  | "measure_local"
  | "export_local"
  | "delete_local"
  | "cloud_ai"
  | "external_share"
  | "github_modify"
  | "production_deploy"
  | "credential_change"
  | "security_policy"
  | "firmware"
  | "privilege_escalation"
  | "destructive"
  | "vehicle_control"
  | "can_transmit"
  | "ecu_program"
  | "actuator_control";

export type ToolErrorCode =
  | "INVALID_INPUT"
  | "PERMISSION_DENIED"
  | "APPROVAL_REQUIRED"
  | "UNAVAILABLE"
  | "STALE"
  | "TIMEOUT"
  | "LIMIT_EXCEEDED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DENIED_BY_POLICY"
  | "INTERNAL";

export interface ToolError {
  code: ToolErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export type ToolResult<T> =
  | { ok: true; data: T; provenance: Provenance; warnings?: string[] }
  | { ok: false; error: ToolError; unavailable?: UnavailablePayload };

export interface UnavailablePayload {
  resource: string;
  reason: string;
  requiredEvidence: string[];
}

export interface Provenance {
  sourceId: string;
  verification: VerificationStatus;
  observedAtUtc: string | null;
  monotonicMs: number | null;
  quality: SampleQuality;
  notes?: string;
}

export interface EvidenceItem {
  id: string;
  kind: EvidenceKind;
  statement: string;
  source: string;
  recordedAtUtc: string;
  caseId?: string;
  confidence?: number;
  relatedTool?: string;
}

export interface SignalSample<T = number> {
  signalId: string;
  value: T | null;
  unit: string;
  provenance: Provenance;
  expiresAfterMs: number;
}

export interface VehicleSpecifications {
  year: number;
  make: string;
  model: string;
  series: string;
  variant: string;
  engineCode: string;
  displacementL: number;
  cylinders: number;
  valvetrain: string;
  fuelSystem: string;
  drivetrain: string;
  transmissionFamily: string;
  transmissionVerification: "unverified" | "owner_confirmed" | "workshop_confirmed";
  infotainmentOem: string;
  headUnit: string;
  canDecoder: string;
}

export interface VehicleProfile {
  schemaVersion: number;
  vehicleId: string;
  displayName: string;
  specifications: VehicleSpecifications;
  serviceHistory: ServiceRecord[];
  modifications: ModificationRecord[];
  diagnosticHistory: string[];
  knownSymptoms: SymptomRecord[];
  verifiedFaults: FaultRecord[];
  completedRepairs: RepairRecord[];
  operatingBaselines: string[];
  sensorAvailability: SensorAvailability[];
  hardwareConfiguration: HardwareRecord[];
  confirmedFieldsLocked: boolean;
  updatedAtUtc: string;
}

export interface ServiceRecord {
  id: string;
  date: string;
  odometerKm: number | null;
  summary: string;
  source: "owner" | "workshop" | "imported";
  confirmed: boolean;
}

export interface ModificationRecord {
  id: string;
  description: string;
  installedOn: string | null;
  confirmed: boolean;
}

export interface SymptomRecord {
  id: string;
  description: string;
  firstObserved: string | null;
  operatingConditions: string;
  status: "reported" | "investigating" | "resolved" | "unrelated";
}

export interface FaultRecord {
  id: string;
  description: string;
  confirmedBy: string;
  confirmedAtUtc: string;
  evidenceIds: string[];
}

export interface RepairRecord {
  id: string;
  description: string;
  completedAt: string | null;
  outcome: string;
  linkedFaultId: string | null;
}

export interface SensorAvailability {
  signalId: string;
  label: string;
  status: "unavailable" | "browser_only" | "import_only" | "unverified_hardware" | "verified";
  notes: string;
}

export interface HardwareRecord {
  id: string;
  component: string;
  status: "owner_reported" | "unverified" | "verified";
  notes: string;
}

export type CaseStatus =
  | "open"
  | "collecting"
  | "hypothesising"
  | "testing"
  | "concluded"
  | "monitoring_repair";

export interface DiagnosticHypothesis {
  id: string;
  cause: string;
  rank: number;
  support: string[];
  against: string[];
  status: "suspected" | "weakened" | "rejected" | "confirmed";
}

export interface DiagnosticTest {
  id: string;
  description: string;
  safetyNotes: string;
  result: string | null;
  recordedAtUtc: string | null;
}

export interface DiagnosticCase {
  schemaVersion: number;
  id: string;
  title: string;
  symptom: string;
  safetyCritical: boolean;
  safetyNotes: string[];
  status: CaseStatus;
  facts: EvidenceItem[];
  hypotheses: DiagnosticHypothesis[];
  tests: DiagnosticTest[];
  conclusion: string | null;
  repairOutcome: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface BaselineRecord {
  schemaVersion: number;
  id: string;
  kind: BaselineKind;
  sampleCount: number;
  mean: number;
  stddev: number;
  min: number;
  max: number;
  unit: string;
  establishedAtUtc: string;
  healthyCandidate: boolean;
  notes: string;
}

export type BaselineKind =
  | "cold_start"
  | "warm_idle"
  | "ac_on"
  | "ac_off"
  | "stationary_rpm"
  | "engine_load"
  | "charging_voltage"
  | "coolant_temperature"
  | "transmission_temperature"
  | "transmission_engagement"
  | "gear_change"
  | "torque_converter"
  | "acoustic"
  | "vibration";

export interface LearningProgress {
  schemaVersion: number;
  lessonId: string;
  title: string;
  status: "not_started" | "in_progress" | "completed";
  score: number | null;
  attempts: number;
  updatedAtUtc: string;
}

export interface Lesson {
  id: string;
  title: string;
  topic: string;
  objective: string;
  principles: string[];
  assignment: string;
  quiz: { question: string; answer: string; explanation: string }[];
  vehicleContext: string;
}

export interface ApprovalRequest {
  id: string;
  action: PermissionClass;
  target: string;
  reason: string;
  status: "pending" | "approved" | "denied" | "expired";
  createdAtUtc: string;
  expiresAtUtc: string;
  decidedAtUtc: string | null;
}

export interface AuditEvent {
  id: string;
  atUtc: string;
  actor: "owner" | "nova" | "system";
  action: string;
  target: string;
  outcome: "allowed" | "denied" | "error" | "pending";
  details: Record<string, unknown>;
}

export interface TaskRecord {
  id: string;
  objective: string;
  definitionOfDone: string[];
  completedWork: string[];
  remainingWork: string[];
  blockers: string[];
  evidenceIds: string[];
  nextAction: string;
  approvalState: "not_required" | "pending" | "approved" | "denied";
  verificationState: "unverified" | "partial" | "verified";
  status: "open" | "blocked" | "complete";
}

export interface SpectrumBin {
  frequencyHz: number;
  magnitude: number;
}

export interface SpectrumResult {
  kind: "acoustic" | "vibration";
  sampleRateHz: number;
  fftSize: number;
  bins: SpectrumBin[];
  rms: number;
  peakFrequencyHz: number | null;
  peakMagnitude: number | null;
  provenance: Provenance;
}

export interface ModelProviderInfo {
  id: string;
  label: string;
  locality: "local_deterministic" | "on_device" | "cloud";
  available: boolean;
  reason: string;
}

export interface DeviceCapabilities {
  indexedDb: boolean;
  microphone: boolean;
  deviceMotion: boolean;
  speechRecognition: boolean;
  speechSynthesis: boolean;
  webAudio: boolean;
  serviceWorker: boolean;
  online: boolean;
  speechProcessing: "unavailable" | "browser_api_locality_unverified";
  localLanguageModel: "not_installed";
}

export interface OrchestratorTurn {
  reply: string;
  specialist: SpecialistId;
  state: AgentState;
  toolsInvoked: { name: string; ok: boolean; summary: string }[];
  evidence: EvidenceItem[];
  caseId: string | null;
  approvalId: string | null;
  education: Lesson | null;
}
