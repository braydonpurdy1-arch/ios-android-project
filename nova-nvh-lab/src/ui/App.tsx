import { useEffect, useMemo, useRef, useState } from "react";
import { createNovaRuntime, type NovaRuntime } from "../agent/runtime/NovaRuntime.ts";
import { IndexedDbStore, indexedDbAvailable } from "../agent/memory/indexedDb.ts";
import { InMemoryStore } from "../agent/memory/store.ts";
import type { AgentState, ApprovalRequest, DiagnosticCase, EvidenceItem, LearningProgress, OrchestratorTurn, VehicleProfile } from "../agent/types.ts";
import { describeBrowserVoice } from "../agent/voice/VoiceCapability.ts";
import { analyseCapture, captureAccelerometer, captureMicrophone } from "../nvh/capture.ts";
import { NovaOrb } from "./NovaOrb.tsx";

interface ChatLine {
  role: "owner" | "nova";
  text: string;
}

export function App() {
  const [runtime, setRuntime] = useState<NovaRuntime | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [state, setState] = useState<AgentState>("idle");
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [input, setInput] = useState("");
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [profile, setProfile] = useState<VehicleProfile | null>(null);
  const [cases, setCases] = useState<DiagnosticCase[]>([]);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [learning, setLearning] = useState<LearningProgress[]>([]);
  const [tools, setTools] = useState<OrchestratorTurn["toolsInvoked"]>([]);
  const [spectrum, setSpectrum] = useState<number[]>([]);
  const [status, setStatus] = useState("Initialising local runtime…");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const voice = useMemo(
    () =>
      describeBrowserVoice(
        typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
        typeof speechSynthesis !== "undefined",
      ),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const store = indexedDbAvailable() ? new IndexedDbStore() : new InMemoryStore();
        const created = await createNovaRuntime(store);
        if (cancelled) return;
        setRuntime(created);
        await refresh(created);
        const storedChat = await created.memory.raw.get<{ id: string; lines: ChatLine[] }>("activity", "conversation");
        if (storedChat?.lines) setChat(storedChat.lines);
        setStatus(indexedDbAvailable() ? "Local IndexedDB memory ready. No cloud model is loaded." : "IndexedDB unavailable; using in-memory store for this session.");
        setState(navigator.onLine ? "idle" : "offline");
      } catch (error) {
        setBootError(error instanceof Error ? error.message : "Failed to start Nova.");
        setState("error");
      }
    })();
    const onOnline = () => setState((s) => (s === "offline" ? "idle" : s));
    const onOffline = () => setState("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  async function refresh(rt: NovaRuntime) {
    setProfile(await rt.memory.getVehicleProfile());
    setCases(await rt.diagnostics.listCases());
    setEvidence(await rt.evidence.list());
    setApprovals(await rt.approvals.list());
    setLearning(await rt.memory.raw.list<LearningProgress>("learning"));
    const acoustic = rt.sensors.acoustic;
    if (acoustic) setSpectrum(acoustic.bins.filter((_, i) => i % 4 === 0).map((b) => b.magnitude));
  }

  async function send(text = input) {
    if (!runtime || !text.trim()) return;
    setChat((lines) => [...lines, { role: "owner", text }]);
    setInput("");
    setState("processing");
    const turn = await runtime.orchestrator.handle(text, "owner");
    setTools(turn.toolsInvoked);
    setState(turn.state);
    setChat((lines) => {
      const next = [...lines, { role: "nova" as const, text: turn.reply }];
      void runtime.memory.raw.put("activity", { id: "conversation", lines: next });
      return next;
    });
    await refresh(runtime);
    if (voice.synthesisSupported && turn.reply.length < 280) {
      setState("speaking");
      const utterance = new SpeechSynthesisUtterance(turn.reply.slice(0, 240));
      utterance.onend = () => setState("idle");
      speechSynthesis.speak(utterance);
    }
  }

  async function measure(kind: "acoustic" | "vibration") {
    if (!runtime) return;
    setState("measuring");
    setStatus(kind === "acoustic" ? "Capturing microphone…" : "Capturing accelerometer…");
    try {
      const capture = kind === "acoustic" ? await captureMicrophone() : await captureAccelerometer();
      const result = analyseCapture(runtime.nvh, capture, kind);
      if (kind === "acoustic") runtime.sensors.setAcoustic(result, capture.samples, capture.sampleRateHz);
      else runtime.sensors.setVibration(result, capture.samples, capture.sampleRateHz);
      await runtime.memory.raw.put("spectra", { id: `${kind}_${Date.now()}`, ...result });
      setSpectrum(result.bins.filter((_, i) => i % 4 === 0).map((b) => b.magnitude));
      setStatus(`${kind} spectrum stored. Peak ${result.peakFrequencyHz?.toFixed(1) ?? "n/a"} Hz. RMS ${result.rms.toFixed(4)}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Measurement failed.");
      setState("error");
      return;
    }
    setState("idle");
  }

  function startListen() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setStatus("Speech recognition is unavailable. Use text input.");
      return;
    }
    const recognition = new Ctor();
    recognition.lang = "en-AU";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      setVoiceLevel(0.8);
      void send(transcript);
    };
    recognition.onerror = (event) => {
      setStatus(`Speech recognition error: ${event.error}. Browser speech locality is unverified.`);
      setListening(false);
      setState("error");
    };
    recognition.onend = () => {
      setListening(false);
      setVoiceLevel(0);
      setState((s) => (s === "listening" ? "idle" : s));
    };
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
    setState("listening");
    setVoiceLevel(0.6);
  }

  function stopListen() {
    recognitionRef.current?.stop();
    speechSynthesis.cancel();
    setListening(false);
    setVoiceLevel(0);
    setState("idle");
    setStatus("Listening and speech cancelled.");
  }

  async function decide(id: string, approved: boolean) {
    if (!runtime) return;
    const decided = await runtime.approvals.decide(id, approved);
    if (approved && decided.status === "approved" && decided.action === "delete_local") {
      const consumed = await runtime.approvals.consumeApproved(id, "delete_local", "all-local-data");
      if (!consumed) {
        setStatus("Delete approval could not be consumed.");
        setState("error");
        return;
      }
      runtime.permissions.grantFromOwner("delete_local");
      await runtime.memory.deleteAllOwnerData();
      runtime.permissions.revoke("delete_local");
      setChat([]);
      setStatus("Local data deleted and the default vehicle profile restored.");
    } else {
      setStatus(approved ? `Approved ${decided.action}.` : `Denied ${decided.action}.`);
    }
    await refresh(runtime);
    setState("idle");
  }

  async function exportData() {
    if (!runtime) return;
    const dump = await runtime.memory.exportAll();
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nova-nvh-lab-export.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Export downloaded as nova-nvh-lab-export.json.");
  }

  async function deleteData() {
    if (!runtime) return;
    const approval = await runtime.approvals.request("delete_local", "all-local-data", "Owner requested deletion of local Nova data.");
    setApprovals(await runtime.approvals.list());
    setStatus(`Deletion requires approval ${approval.id}. Use Approve in the Approvals panel.`);
    setState("awaiting_approval");
  }

  async function runSelfTest() {
    if (!runtime) return;
    setState("processing");
    const result = await runtime.tools.invoke("runApplicationSelfTest", {}, { now: Date.now(), actor: "owner" });
    setStatus(result.ok ? `Self-test ${(result.data as { passed: boolean }).passed ? "passed" : "failed"}.` : result.error.message);
    setState("idle");
  }

  if (bootError) {
    return <div className="app"><p className="amber">{bootError}</p></div>;
  }

  const snapshot = runtime?.sensors.snapshot() ?? [];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          NOVAFORGE AUTOMOTIVE LABS
          <strong>Nova NVH Lab</strong>
        </div>
        <div className="small">
          {profile?.displayName ?? "Loading vehicle profile"}
          <div>{status}</div>
        </div>
        <div className="tag amber">{state}</div>
      </header>

      <main className="workspace">
        <section className="panel">
          <h2>Vehicle health</h2>
          <p className="small">{profile?.specifications.engineCode} · {profile?.specifications.drivetrain}</p>
          <p className="small">Transmission: {profile?.specifications.transmissionFamily}</p>
          <h3>NVH capture</h3>
          {spectrum.length === 0 && <p className="small">No spectrum captured yet.</p>}
          <canvas
            className="spectrum"
            width={320}
            height={92}
            ref={(node) => {
              if (!node) return;
              const ctx = node.getContext("2d");
              if (!ctx) return;
              ctx.clearRect(0, 0, node.width, node.height);
              ctx.strokeStyle = "#42BFFF";
              ctx.beginPath();
              spectrum.forEach((mag, i) => {
                const x = (i / Math.max(1, spectrum.length - 1)) * node.width;
                const y = node.height - Math.min(node.height, mag * 80);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              });
              ctx.stroke();
            }}
          />
          <div className="row">
            <button className="btn" onClick={() => void measure("acoustic")}>Measure mic</button>
            <button className="btn" onClick={() => void measure("vibration")}>Measure accel</button>
          </div>
          <div className="kv">
            {snapshot.map((sample) => (
              <FragmentRow
                key={sample.signalId}
                label={sample.signalId}
                value={
                  sample.provenance.verification === "unavailable" || sample.provenance.verification === "stale"
                    ? sample.provenance.verification
                    : `${sample.value ?? "—"} ${sample.unit}`
                }
              />
            ))}
          </div>
          <h3>Sensors</h3>
          <div className="list">
            {profile?.sensorAvailability.map((sensor) => (
              <div key={sensor.signalId}>
                <span className="tag">{sensor.status}</span> {sensor.label}
              </div>
            ))}
          </div>
        </section>

        <section className="panel center">
          <NovaOrb state={state} voiceLevel={voiceLevel} />
          <div className="small">Active mode: {runtime?.orchestrator.lastTurn?.specialist ?? "standby"}</div>
          <div className="conversation">
            <div className="messages">
              {chat.map((line, i) => (
                <div key={i} className={`bubble ${line.role}`}>{line.text}</div>
              ))}
            </div>
            <div className="composer">
              <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Describe a symptom, ask for a lesson, or request a calculation." />
              <button className="btn" onClick={() => void send()}>Send</button>
            </div>
            <div className="row">
              <button className="btn" onClick={startListen} disabled={listening}>Push to talk</button>
              <button className="btn ghost" onClick={stopListen}>Stop / cancel</button>
              <button className="btn ghost" onClick={() => void runSelfTest()}>Self-test</button>
            </div>
            <p className="small">{voice.processingLabel}</p>
          </div>
        </section>

        <section className="panel">
          <h2>Evidence</h2>
          <div className="list">
            {evidence.slice(0, 8).map((item) => (
              <div key={item.id}><span className="tag">{item.kind}</span> {item.statement}</div>
            ))}
            {evidence.length === 0 && <div className="small">No evidence stored yet.</div>}
          </div>
          <h3>Tool activity</h3>
          <div className="list">
            {tools.map((tool, i) => (
              <div key={`${tool.name}-${i}`}>{tool.name}: {tool.summary}</div>
            ))}
          </div>
          <h3>Diagnostic history</h3>
          <div className="list">
            {cases.slice(0, 6).map((item) => (
              <div key={item.id}>{item.title} · {item.status}{item.safetyCritical ? " · safety" : ""}</div>
            ))}
          </div>
          <h3>Learning</h3>
          <div className="list">
            {learning.map((item) => (
              <div key={item.lessonId}>{item.title} · {item.status}</div>
            ))}
          </div>
          <h3>Approvals</h3>
          <div className="list">
            {approvals.filter((a) => a.status === "pending").map((item) => (
              <div key={item.id}>
                {item.action}: {item.reason}
                <div className="row">
                  <button className="btn" onClick={() => void decide(item.id, true)}>Approve</button>
                  <button className="btn amber" onClick={() => void decide(item.id, false)}>Deny</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="dock">
        <span className="small">Offline-first · no hidden telemetry · vehicle control disabled</span>
        <div className="row">
          <button className="btn ghost" onClick={() => void exportData()}>Export data</button>
          <button className="btn amber" onClick={() => void deleteData()}>Delete data</button>
        </div>
      </footer>
    </div>
  );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span className="muted">{label}</span>
      <span>{value}</span>
    </>
  );
}
