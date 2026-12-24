import { SCHEMA_VERSION, type VehicleProfile } from "../types.ts";
import { nowUtc } from "../ids.ts";

export const DEFAULT_VEHICLE_ID = "vf-sv6-s2-black-edition";

export function createDefaultVehicleProfile(): VehicleProfile {
  return {
    schemaVersion: SCHEMA_VERSION,
    vehicleId: DEFAULT_VEHICLE_ID,
    displayName: "2016 Holden VF Commodore SV6 Series II Black Edition",
    specifications: {
      year: 2016,
      make: "Holden",
      model: "Commodore",
      series: "VF Series II",
      variant: "SV6 Black Edition",
      engineCode: "LFX",
      displacementL: 3.6,
      cylinders: 6,
      valvetrain: "DOHC with variable valve timing (owner-specified LFX family; timing details unverified on this vehicle)",
      fuelSystem: "Direct injection (owner-specified LFX family; vehicle-specific confirmation pending)",
      drivetrain: "Rear-wheel drive",
      transmissionFamily: "GM 6L50 automatic (subject to vehicle-specific verification)",
      transmissionVerification: "unverified",
      infotainmentOem: "Panasonic MyLink",
      headUnit: "TS-series Android aftermarket head unit",
      canDecoder: "RAISE CAN decoder",
    },
    serviceHistory: [],
    modifications: [
      {
        id: "mod_ts_head_unit",
        description: "TS-series Android aftermarket head unit installed. Original Panasonic MyLink retained as owner-reported hardware context.",
        installedOn: null,
        confirmed: false,
      },
    ],
    diagnosticHistory: [],
    knownSymptoms: [],
    verifiedFaults: [],
    completedRepairs: [],
    operatingBaselines: [],
    sensorAvailability: [
      { signalId: "engine_rpm", label: "Engine RPM", status: "unavailable", notes: "No verified live source in this candidate." },
      { signalId: "vehicle_speed", label: "Vehicle speed", status: "unavailable", notes: "GPS speed is not vehicle speed. No verified vehicle-speed source." },
      { signalId: "coolant_temp", label: "Coolant temperature", status: "unavailable", notes: "Requires a verified passive or approved source." },
      { signalId: "battery_voltage", label: "Charging voltage", status: "unavailable", notes: "Browser Battery API is not vehicle charging voltage." },
      { signalId: "trans_temp", label: "Transmission temperature", status: "unavailable", notes: "No verified transmission-temperature source." },
      { signalId: "gear", label: "Selected gear", status: "unavailable", notes: "Not inferred from PRND indication or speed." },
      { signalId: "turbine_rpm", label: "Transmission input/turbine speed", status: "unavailable", notes: "Required for slip calculation." },
      { signalId: "output_rpm", label: "Transmission output speed", status: "unavailable", notes: "Required for measured gear ratio." },
      { signalId: "dtc", label: "Diagnostic trouble codes", status: "unavailable", notes: "No DTC reader is connected. Codes are never invented." },
      { signalId: "microphone", label: "Cabin microphone", status: "browser_only", notes: "Available only after the browser grants microphone permission." },
      { signalId: "accelerometer", label: "Device accelerometer", status: "browser_only", notes: "DeviceMotion, not a calibrated chassis accelerometer." },
    ],
    hardwareConfiguration: [
      { id: "hw_engine", component: "3.6L LFX V6", status: "owner_reported", notes: "Owner-specified. Compression, timing marks and injector data are not stored as confirmed measurements." },
      { id: "hw_trans", component: "GM 6L50 automatic", status: "unverified", notes: "Must be verified on the vehicle before using family data as fact." },
      { id: "hw_hu", component: "TS-series Android head unit", status: "owner_reported", notes: "Exact Android version, ABI, MCU and serial permissions remain undiscovered." },
      { id: "hw_raise", component: "RAISE CAN decoder", status: "unverified", notes: "UART framing, baud and decode maps are unverified hypotheses, not confirmed protocol." },
      { id: "hw_mylink", component: "Panasonic MyLink", status: "owner_reported", notes: "Original infotainment retained according to owner brief." },
    ],
    confirmedFieldsLocked: true,
    updatedAtUtc: nowUtc(),
  };
}

export const UNVERIFIED_6L50_REFERENCE_RATIOS = {
  source: "Commonly published GM 6L50 family ratios. Not verified on this vehicle.",
  verification: "unverified" as const,
  ratios: {
    "1": 4.065,
    "2": 2.371,
    "3": 1.551,
    "4": 1.157,
    "5": 0.853,
    "6": 0.674,
    R: 3.2,
  },
};
