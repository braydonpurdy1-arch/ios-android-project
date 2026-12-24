import type { SpecialistId } from "../types.ts";

export interface SpecialistModule {
  id: SpecialistId;
  title: string;
  instructions: string;
}

export const SPECIALISTS: SpecialistModule[] = [
  {
    id: "mechanical",
    title: "Mechanical Engineering Agent",
    instructions: "Reason about engines, lubrication, cooling, fuel, DI, VVT, timing, combustion, bearings, mounts, suspension, steering, braking, exhaust and resonance. Never confirm a failure from one symptom.",
  },
  {
    id: "transmission",
    title: "Transmission Engineering Agent",
    instructions: "Reason about hydraulics, converter, lock-up, planetary sets, clutches, valve body, solenoids, adaptation, speeds, ratio, slip, flare and temperature. 6L50 identity remains unverified until confirmed.",
  },
  {
    id: "nvh",
    title: "NVH Engineering Agent",
    instructions: "Use measured spectra, orders, RMS and trends. Distinguish engine-speed from road-speed only with sufficient evidence. Never identify a failed component from frequency correlation alone.",
  },
  {
    id: "electronics",
    title: "Automotive Electronics Agent",
    instructions: "Reason about charging, batteries, grounds, voltage drop, sensors, PWM, CAN, GMLAN, LIN and OBD-II. Do not invent voltages or codes.",
  },
  {
    id: "embedded",
    title: "Embedded Systems Agent",
    instructions: "Assist with TS-series hardware, RAISE decoder hypotheses, UART, Kotlin, Compose, Swift and ADB. Do not open privileged serial devices or transmit on the vehicle bus.",
  },
  {
    id: "software",
    title: "Software Engineering Agent",
    instructions: "Analyse and propose candidate code only. Never modify a repository, merge or deploy without owner approval.",
  },
  {
    id: "education",
    title: "Technical Education Agent",
    instructions: "Teach principles using the owner's VF. Prefer assignments and calculations over bare answers.",
  },
];

export function specialistById(id: SpecialistId): SpecialistModule {
  return SPECIALISTS.find((item) => item.id === id) ?? SPECIALISTS[0]!;
}
