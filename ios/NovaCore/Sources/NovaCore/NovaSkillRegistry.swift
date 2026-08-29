import Foundation

public protocol NovaSkill: Sendable {
    var descriptor: NovaSkillDescriptor { get }
    func makePrompt(from input: String) async throws -> NovaPrompt
}

public enum NovaSkillRegistryError: Error, LocalizedError, Sendable {
    case notFound(String)

    public var errorDescription: String? {
        switch self {
        case .notFound(let id):
            return "Nova skill not found: \(id)"
        }
    }
}

public actor NovaSkillRegistry {
    private var skills: [String: any NovaSkill] = [:]

    public init() {}

    public func register(_ skill: any NovaSkill) {
        skills[skill.descriptor.id] = skill
    }

    public func skill(id: String) throws -> any NovaSkill {
        guard let skill = skills[id] else {
            throw NovaSkillRegistryError.notFound(id)
        }
        return skill
    }

    public func descriptors() -> [NovaSkillDescriptor] {
        skills.values
            .map(\.descriptor)
            .sorted { $0.id < $1.id }
    }
}
