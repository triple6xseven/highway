import Foundation

/// Restricted development lab candidate. There is deliberately no vehicle,
/// handling, weather, event, network, route or restored-state selector.
/// This is NOT a global ride qualification or an activated app feature.
/// The separate strict ZXC Sport-only gate must pass before integrating it.
struct GroundedZxcSportLab {
    static let vehicleID = 31
    static let handling = "sport"
    private var ride: GroundedCanyonRide

    static func configuration() throws -> GroundedPassConfiguration {
        try GroundedPassConfiguration(handling: Self.handling,
            ruleset: GroundedPassConfiguration.ruleset, scope: "standalone-pass", stock: true,
            practice: true, resolvedRailHistory: true)
    }

    init() throws {
        let configuration = try Self.configuration()
        ride = try GroundedCanyonRide(vehicleID: Self.vehicleID, configuration: configuration,
                                     event: "practice", forecast: "clear", online: false)
        guard ride.vehicleName == "ZXC mobile", ride.snapshot.ground.vehicleID == Self.vehicleID,
              ride.snapshot.ground.handling == Self.handling else { throw GroundedRideError.unsupportedMode }
    }

    var snapshot: GroundedRideSnapshot { ride.snapshot }
    var stopReceipt: GroundedRideReceipt? { ride.stopReceipt }
    var vehicleName: String { ride.vehicleName }

    @discardableResult
    mutating func step(_ command: PassAssistCommand, dt: Double = TickClock.stepSeconds) -> GroundedRideReceipt {
        ride.step(command, dt: dt)
    }
}
