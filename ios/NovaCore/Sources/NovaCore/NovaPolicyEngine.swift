import Foundation

public struct NovaPolicyEngine: Sendable {
    public init() {}

    public func evaluate(_ action: NovaAction) -> NovaPolicyDecision {
        switch action.risk {
        case .readOnly:
            return .allow
        case .stateChanging:
            return .requireOwnerApproval
        case .safetyCritical:
            return .deny(
                reason: "Safety-critical actions are denied by Nova policy."
            )
        }
    }
}

public protocol NovaApprovalProvider: Sendable {
    func requestApproval(for action: NovaAction) async -> Bool
}

public struct DenyByDefaultApprovalProvider: NovaApprovalProvider {
    public init() {}

    public func requestApproval(for action: NovaAction) async -> Bool {
        false
    }
}
