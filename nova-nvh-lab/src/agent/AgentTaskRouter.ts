import type { SpecialistId } from "./types.ts";

export interface RoutedTask {
  specialist: SpecialistId;
  intent: string;
  diagnostic: boolean;
  education: boolean;
  calculation: string | null;
}

export class AgentTaskRouter {
  route(text: string): RoutedTask {
    const q = text.toLowerCase();
    if (/\b(lesson|teach|quiz|learn|training)\b|explain how/.test(q)) {
      return { specialist: "education", intent: "education", diagnostic: false, education: true, calculation: null };
    }
    if (/\b(code|bug|typescript|kotlin|swift|refactor|github)\b|unit test|pull request/.test(q)) {
      return { specialist: "software", intent: "software", diagnostic: false, education: false, calculation: null };
    }
    if (/head unit|\braise\b|\buart\b|can decoder|\bmcu\b|\badb\b|compose|android auto|mylink/.test(q)) {
      return { specialist: "embedded", intent: "embedded", diagnostic: false, education: false, calculation: null };
    }
    if (/voltage|battery|alternator|ground|fuse|relay|can bus|gmlan|\bobd\b|\bpwm\b|wiring/.test(q)) {
      return {
        specialist: "electronics",
        intent: "electronics",
        diagnostic: /diagnos|fault|not charging|won't start|will not start/.test(q),
        education: false,
        calculation: /voltage drop/.test(q) ? "voltage_drop" : null,
      };
    }
    if (/\b(shift|flare|slip|converter|gear|transmission|engagement)\b|6l50/.test(q)) {
      return {
        specialist: "transmission",
        intent: "transmission",
        diagnostic: true,
        education: false,
        calculation: /\bslip\b/.test(q) ? "slip" : /\bratio\b/.test(q) ? "ratio" : null,
      };
    }
    if (/vibrat|\bnvh\b|\bfft\b|spectrum|noise|drone|boom|harmonic|\border\b|\brms\b|accelerometer|microphone/.test(q)) {
      return { specialist: "nvh", intent: "nvh", diagnostic: true, education: false, calculation: /\border\b/.test(q) ? "order" : null };
    }
    if (/diagnos|symptom|fault|noise|rough|misfire|overheat|brake|steer/.test(q)) {
      return { specialist: "mechanical", intent: "mechanical", diagnostic: true, education: false, calculation: null };
    }
    return { specialist: "mechanical", intent: "general", diagnostic: false, education: false, calculation: null };
  }
}
