import XCTest
@testable import NovaCore

final class NovaCoreTests: XCTestCase {
    func testReadOnlyActionsAreAllowed() {
        let engine = NovaPolicyEngine()
        let action = NovaAction(name: "read", risk: .readOnly)
        XCTAssertEqual(engine.evaluate(action), .allow)
    }

    func testStateChangesRequireOwnerApproval() {
        let engine = NovaPolicyEngine()
        let action = NovaAction(name: "write", risk: .stateChanging)
        XCTAssertEqual(engine.evaluate(action), .requireOwnerApproval)
    }

    func testSafetyCriticalActionsAreDenied() {
        let engine = NovaPolicyEngine()
        let action = NovaAction(name: "vehicle-control", risk: .safetyCritical)

        guard case .deny = engine.evaluate(action) else {
            XCTFail("Safety-critical action must be denied")
            return
        }
    }
}
