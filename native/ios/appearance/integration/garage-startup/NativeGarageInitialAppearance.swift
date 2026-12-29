import Foundation

/// Initial appearance only. No UI, physics, frame callback, file writes,
/// synthetic display receipt, or migration of unrelated save data.
struct NativeGarageInitialAppearance:Equatable {
    enum Status:Equatable {case factory, saved, unavailable}
    let descriptor:NativeBodyAppearanceDescriptor
    let finish:NativeVehicleFinish
    let status:Status
    var requiresExplicitStock:Bool {status == .unavailable}
    static func factory(status:Status = .factory)throws->Self {
        try .init(descriptor:.init(vehicleID:31,equipped:.stock),finish:.stock(vehicleID:31),status:status)
    }
    /// A single app-private path shared with the existing garage. Locating
    /// it creates no folder or file; actual Apply is the only writer.
    static func applicationDirectory()->URL? {
        FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first?
            .appendingPathComponent("NativeGarage",isDirectory:true)
    }
    @MainActor static func read(directory:URL?)throws->Self {
        guard let directory else{return try factory(status:.unavailable)}
        do {
            let body=try NativeGarageKitFileStore(directory:directory).load(vehicleID:31)
            let finish=try NativeFinishFileStore(directory:directory).load(vehicleID:31)
            // Validate both independently stored records before exposing any
            // non-stock selection. Unsupported stripe may remain on disk.
            _=try finish.finish.preparedColors()
            let d=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:body.state.equipped)
            return .init(descriptor:d,finish:finish.finish,status:body.revision==0 && finish.revision==0 ? .factory:.saved)
        }catch{return try factory(status:.unavailable)}
    }
}

/// The stock exception is a deliberate route-local choice, not a save repair
/// or a permission that can carry over to a newly constructed scene.
struct NativeGarageInitialAdmission {
    let status:NativeGarageInitialAppearance.Status
    private(set) var stockAccepted=false
    var requiresExplicitStock:Bool {status == .unavailable && !stockAccepted}
    var editingAllowed:Bool {status != .unavailable}
    mutating func authorize(explicitStock:Bool)->Bool {
        guard !requiresExplicitStock || explicitStock else{return false}
        if status == .unavailable {stockAccepted=true}
        return true
    }
}
