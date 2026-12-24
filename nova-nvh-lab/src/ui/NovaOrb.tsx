import { useEffect, useRef } from "react";
import type { AgentState } from "../agent/types.ts";

const STATE_ENERGY: Record<AgentState, number> = {
  idle: 0.28,
  listening: 0.72,
  processing: 0.55,
  analysing: 0.64,
  measuring: 0.8,
  speaking: 0.7,
  awaiting_approval: 0.48,
  offline: 0.16,
  error: 0.4,
};

export function NovaOrb({
  state,
  voiceLevel,
}: {
  state: AgentState;
  voiceLevel: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const voiceRef = useRef(voiceLevel);
  stateRef.current = state;
  voiceRef.current = voiceLevel;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let raf = 0;
    const stars = Array.from({ length: 70 }, (_, i) => ({
      r: 8 + ((i * 17) % 46),
      a: (i * 0.37) % (Math.PI * 2),
      s: 0.4 + ((i * 13) % 10) / 18,
    }));

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const size = canvas.clientWidth;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const radius = size * 0.38;
      const energy = Math.min(1, STATE_ENERGY[stateRef.current] + voiceRef.current * 0.35);
      const t = frame / 60;

      const glow = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.35);
      glow.addColorStop(0, `rgba(66,191,255,${0.18 + energy * 0.25})`);
      glow.addColorStop(0.55, `rgba(20,70,110,${0.12 + energy * 0.1})`);
      glow.addColorStop(1, "rgba(8,11,16,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      const glass = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, radius * 0.1, cx, cy, radius);
      glass.addColorStop(0, "rgba(180,220,255,0.18)");
      glass.addColorStop(0.45, "rgba(12,22,34,0.92)");
      glass.addColorStop(1, "rgba(4,7,12,0.98)");
      ctx.fillStyle = glass;
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.18);
      for (const star of stars) {
        const x = Math.cos(star.a + t * star.s * 0.15) * star.r * (radius / 52);
        const y = Math.sin(star.a * 1.3 + t * star.s * 0.12) * star.r * (radius / 58);
        ctx.fillStyle = `rgba(180,220,255,${0.25 + energy * 0.45})`;
        ctx.fillRect(x, y, 1.4, 1.4);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.strokeStyle = `rgba(66,191,255,${0.25 + energy * 0.5})`;
      ctx.lineWidth = 2 + energy * 3;
      ctx.arc(cx, cy, radius * (0.72 + Math.sin(t * (stateRef.current === "listening" || stateRef.current === "measuring" ? 6 : 1.4)) * 0.02), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.strokeStyle = stateRef.current === "error" ? "rgba(230,180,92,0.9)" : `rgba(140,210,255,${0.45 + energy * 0.4})`;
      ctx.lineWidth = 2;
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.arc(cx - radius * 0.18, cy - radius * 0.22, radius * 0.62, Math.PI * 1.05, Math.PI * 1.55);
      ctx.stroke();

      frame += 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`orb-wrap state-${state}`} aria-label={`Nova orb state ${state}`}>
      <canvas ref={canvasRef} className="orb-canvas" />
      <div className="orb-state">{state.replace("_", " ")}</div>
    </div>
  );
}
