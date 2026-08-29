import Foundation

public enum NovaActionRisk: String, Codable, Sendable {
    case readOnly
    case stateChanging
    case safetyCritical
}

public struct NovaAction: Identifiable, Codable, Sendable, Equatable {
    public let id: UUID
    public let name: String
    public let target: String?
    public let risk: NovaActionRisk

    public init(
        id: UUID = UUID(),
        name: String,
        target: String? = nil,
        risk: NovaActionRisk
    ) {
        self.id = id
        self.name = name
        self.target = target
        self.risk = risk
    }
}

public enum NovaPolicyDecision: Sendable, Equatable {
    case allow
    case requireOwnerApproval
    case deny(reason: String)
}

public enum NovaModelLocality: String, Codable, Sendable {
    case onDevice
    case privateCloud
    case cloud
}

public enum NovaModelCapability: String, Codable, Hashable, Sendable {
    case textGeneration
    case toolCalling
    case vision
    case structuredOutput
}

public struct NovaPrompt: Sendable, Equatable {
    public let text: String
    public let requiredCapabilities: Set<NovaModelCapability>
    public let preferLocal: Bool

    public init(
        text: String,
        requiredCapabilities: Set<NovaModelCapability> = [.textGeneration],
        preferLocal: Bool = true
    ) {
        self.text = text
        self.requiredCapabilities = requiredCapabilities
        self.preferLocal = preferLocal
    }
}

public struct NovaResponse: Sendable, Equatable {
    public let text: String
    public let modelID: String
    public let locality: NovaModelLocality

    public init(text: String, modelID: String, locality: NovaModelLocality) {
        self.text = text
        self.modelID = modelID
        self.locality = locality
    }
}

public struct NovaSkillDescriptor: Identifiable, Codable, Sendable, Equatable {
    public let id: String
    public let version: String
    public let displayName: String
    public let triggers: [String]
    public let risk: NovaActionRisk
    public let requiredCapabilities: Set<NovaModelCapability>

    public init(
        id: String,
        version: String,
        displayName: String,
        triggers: [String],
        risk: NovaActionRisk,
        requiredCapabilities: Set<NovaModelCapability> = [.textGeneration]
    ) {
        self.id = id
        self.version = version
        self.displayName = displayName
        self.triggers = triggers
        self.risk = risk
        self.requiredCapabilities = requiredCapabilities
    }
}
