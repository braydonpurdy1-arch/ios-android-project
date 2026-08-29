import Foundation

public protocol NovaLanguageModel: Sendable {
    var id: String { get }
    var locality: NovaModelLocality { get }
    var capabilities: Set<NovaModelCapability> { get }

    func generate(_ prompt: NovaPrompt) async throws -> NovaResponse
}

public enum NovaModelRouterError: Error, LocalizedError, Sendable {
    case noCompatibleModel

    public var errorDescription: String? {
        switch self {
        case .noCompatibleModel:
            return "No approved model satisfies the requested capabilities."
        }
    }
}

public actor NovaModelRouter {
    private var models: [any NovaLanguageModel]

    public init(models: [any NovaLanguageModel] = []) {
        self.models = models
    }

    public func register(_ model: any NovaLanguageModel) {
        models.removeAll { $0.id == model.id }
        models.append(model)
    }

    public func select(for prompt: NovaPrompt) throws -> any NovaLanguageModel {
        let compatible = models.filter {
            $0.capabilities.isSuperset(of: prompt.requiredCapabilities)
        }

        if prompt.preferLocal,
           let local = compatible.first(where: { $0.locality == .onDevice }) {
            return local
        }

        guard let model = compatible.first else {
            throw NovaModelRouterError.noCompatibleModel
        }

        return model
    }
}
