package au.novaforge.nvh

/**
 * Typed contracts for a future Android / VF Command Center integration.
 * This candidate does not bind vehicle services, open serial devices or transmit CAN.
 */
enum class VerificationStatus { UNAVAILABLE, SIMULATED, STALE, USER_SUPPLIED, IMPORTED_RECORDING, BROWSER_SENSOR, VERIFIED_LIVE }

data class ToolError(val code: String, val message: String)

sealed class ToolResult<out T> {
    data class Ok<T>(val data: T, val verification: VerificationStatus) : ToolResult<T>()
    data class Err(val error: ToolError) : ToolResult<Nothing>()
}

interface NovaToolRegistry {
    suspend fun invoke(name: String, input: Map<String, Any?>): ToolResult<Any?>
}

interface LocalMemoryStore {
    suspend fun exportAll(): Map<String, Any?>
    suspend fun deleteAllOwnerData()
}

object DisabledVehicleControl {
    fun transmitCan(): ToolResult<Nothing> =
        ToolResult.Err(ToolError("DENIED_BY_POLICY", "CAN transmission is disabled."))
}
