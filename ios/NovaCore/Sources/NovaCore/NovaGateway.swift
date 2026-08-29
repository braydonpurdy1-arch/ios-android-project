import Foundation

public enum NovaGatewayError: Error, LocalizedError, Sendable {
    case ownerApprovalDenied
    case policyDenied(String)

    public var errorDescription: String? {
        switch self {
        case .ownerApprovalDenied:
            return "Owner approval was not granted."
        case .policyDenied(let reason):
            return reason
        }
    }
}

public actor NovaGateway {
    private let registry: NovaSkillRegistry
    private let router: NovaModelRouter
    private let policy: NovaPolicyEngine
    private let approvals: any NovaApprovalProvider

    public init(
        registry: NovaSkillRegistry,
        router: NovaModelRouter,
        policy: NovaPolicyEngine = NovaPolicyEngine(),
        approvals: any NovaApprovalProvider = DenyByDefaultApprovalProvider()
    ) {
        self.registry = registry
        self.router = router
        self.policy = policy
        self.approvals = approvals
    }

    public func run(
        skillID: String,
        input: String,
        target: String? = nil
    ) async throws -> NovaResponse {
        let skill = try await registry.skill(id: skillID)
        let descriptor = skill.descriptor
        let action = NovaAction(
            name: descriptor.id,
            target: target,
            risk: descriptor.risk
        )

        switch policy.evaluate(action) {
        case .allow:
            break
        case .requireOwnerApproval:
            guard await approvals.requestApproval(for: action) else {
                throw NovaGatewayError.ownerApprovalDenied
            }
        case .deny(let reason):
            throw NovaGatewayError.policyDenied(reason)
        }

        var prompt = try await skill.makePrompt(from: input)
        if !prompt.requiredCapabilities.isSuperset(of: descriptor.requiredCapabilities) {
            prompt = NovaPrompt(
                text: prompt.text,
                requiredCapabilities: prompt.requiredCapabilities.union(descriptor.requiredCapabilities),
                preferLocal: prompt.preferLocal
            )
        }

        let model = try await router.select(for: prompt)
        return try await model.generate(prompt)
    }
}
