import Foundation

/// Source snapshots are measurements or showroom labels, never physics inputs.
struct GarageCatalogSourceRow: Equatable {
    let id: Int
    let name, title: String
    let familyID: Int
    let secondsTo100: Double
    let peakKmh: Int
    let stopMetres: Double
    let classicTopKmh, classicPowerPercent, classicGrip, classicSlideDegrees: Int
}

struct NativeGarageVehicleCard {
    let source: GarageCatalogSourceRow
    let stock: TuningSetup
    let factoryFinish: NativeVehicleFinish
    var id: Int { source.id }
    var title: String { source.title }
    var subtitle: String { stock.description + " · " + stock.drive }
    /// Unlike the web roster, runtime installability is NOT inferable here.
    /// This card says only that the original car can be browsed.
}

enum NativeGarageCatalog {
    enum Failure: Error, Equatable { case invalidVehicle, sourceMismatch }
    static let initialVehicleID = 31  // native ZXC-first policy, not the web fallback 0
    static var count: Int { GarageCatalogSourceRow.original.count }

    /// Materialize once; browsing and drawing do not rebuild car data.
    private static let cards: Result<[NativeGarageVehicleCard], Error> = Result {
        try GarageCatalogSourceRow.original.enumerated().map { id, row in
            let stock = try NativeTuning.setup(vehicleID: id)
            let finish = try NativeVehicleFinish.stock(vehicleID: id)
            guard row.id == id, row.name == stock.name, (0..<7).contains(row.familyID) else {
                throw Failure.sourceMismatch
            }
            return NativeGarageVehicleCard(source: row, stock: stock, factoryFinish: finish)
        }
    }

    static func vehicle(_ id: Int) throws -> NativeGarageVehicleCard {
        guard (0..<count).contains(id) else { throw Failure.invalidVehicle }
        return try cards.get()[id]
    }
    static func all() throws -> [NativeGarageVehicleCard] { try cards.get() }
    static func next(_ id: Int, forward: Bool) throws -> NativeGarageVehicleCard {
        _ = try vehicle(id)
        return try vehicle((id + (forward ? 1 : count - 1)) % count)
    }
}
