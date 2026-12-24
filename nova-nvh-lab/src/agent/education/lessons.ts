import type { Lesson } from "../types.ts";

export const BUILTIN_LESSONS: Lesson[] = [
  {
    id: "lesson_engine_orders",
    title: "Engine orders on the LFX V6",
    topic: "NVH",
    objective: "Calculate an engine order from a measured frequency and RPM, and explain why an order match is not a failed-part diagnosis.",
    principles: [
      "Crankshaft frequency in hertz is RPM divided by 60.",
      "Order = frequency_Hz × 60 / RPM.",
      "A four-stroke V6 firing order contribution is three combustion events per crank revolution, so firing frequency is 3 × crank Hz.",
      "A peak near an expected order is a correlation. Mounts, exhaust, tyres and accessories can produce similar peaks.",
    ],
    assignment: "If a cabin recording shows a dominant peak at 90 Hz while the tachometer reads 1800 rpm, calculate the order and the first three crank orders' frequencies. Then list two non-engine sources that could still be responsible.",
    quiz: [
      {
        question: "At 1800 rpm, what is crankshaft frequency?",
        answer: "30 Hz",
        explanation: "1800 / 60 = 30 Hz.",
      },
      {
        question: "Can a 3rd-order peak prove a failed engine mount?",
        answer: "No",
        explanation: "Frequency correlation alone cannot identify a failed component.",
      },
    ],
    vehicleContext: "Owner vehicle: 2016 VF SV6 Series II, 3.6L LFX V6. Use measured RPM only; do not invent a tachometer reading.",
  },
  {
    id: "lesson_voltage_drop",
    title: "Voltage-drop testing",
    topic: "Automotive electronics",
    objective: "Compute voltage drop and explain why a battery voltage number alone does not confirm an alternator fault.",
    principles: [
      "Voltage drop = source voltage − load voltage, measured while current is flowing.",
      "A high drop on a cable or ground path can starve a module even when the battery looks acceptable unloaded.",
      "Charging-system diagnosis needs engine-off voltage, running voltage, and loaded voltage-drop measurements.",
    ],
    assignment: "If the battery post measures 14.2 V and the under-bonnet fuse feed measures 13.7 V with the engine running, calculate the drop. State what additional measurement is still missing before blaming the alternator.",
    quiz: [
      {
        question: "Voltage drop from 14.2 V to 13.7 V is?",
        answer: "0.5 V",
        explanation: "14.2 − 13.7 = 0.5 V.",
      },
    ],
    vehicleContext: "No charging-voltage sensor is currently verified on this VF. Meter readings must be entered by the owner.",
  },
  {
    id: "lesson_converter_slip",
    title: "Torque-converter slip",
    topic: "Transmission",
    objective: "Calculate slip from engine RPM and turbine RPM, and refuse the calculation when turbine speed is unavailable.",
    principles: [
      "Slip percent = (engine RPM − turbine RPM) / engine RPM × 100.",
      "Lock-up should reduce slip, but the expected residual depends on verified transmission data.",
      "The GM 6L50 identification on this vehicle is still unverified.",
    ],
    assignment: "If engine speed is 2000 rpm and turbine speed is 1900 rpm, calculate slip. Then explain why Nova will not invent turbine RPM from vehicle speed.",
    quiz: [
      {
        question: "Slip for 2000 rpm engine and 1900 rpm turbine?",
        answer: "5%",
        explanation: "(2000 − 1900) / 2000 × 100 = 5%.",
      },
    ],
    vehicleContext: "Turbine speed is currently unavailable. The tool must return unavailable rather than a fabricated slip value.",
  },
];

export function lessonById(id: string): Lesson | undefined {
  return BUILTIN_LESSONS.find((lesson) => lesson.id === id);
}

export function lessonForQuery(query: string): Lesson {
  const q = query.toLowerCase();
  if (/volt|battery|alternator|ground/.test(q)) return BUILTIN_LESSONS[1]!;
  if (/slip|converter|transmission|gear/.test(q)) return BUILTIN_LESSONS[2]!;
  return BUILTIN_LESSONS[0]!;
}
