import Foundation

/// Typed contracts for a future iPhone companion integration.
/// No vehicle command, cloud credential or live telemetry source is included.

enum VerificationStatus: String {
    case unavailable, simulated, stale, userSupplied, importedRecording, browserSensor, verifiedLive
}

struct ToolError: Error {
    let code: String
    let message: String
}

enum ToolResult<T> {
    case ok(T, VerificationStatus)
    case err(ToolError)
}

protocol NovaToolRegistry {
    func invoke(name: String, input: [String: Any]) async -> ToolResult<Any>
}

protocol LocalMemoryStore {
    func exportAll() async throws -> [String: Any]
    func deleteAllOwnerData() async throws
}

enum DisabledVehicleControl {
    static func transmitCan() -> ToolResult<Never> {
        .err(ToolError(code: "DENIED_BY_POLICY", message: "CAN transmission is disabled."))
    }
}
