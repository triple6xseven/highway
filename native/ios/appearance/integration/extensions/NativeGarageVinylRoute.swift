import UIKit
import CoreGraphics

/// Vinyl is exposed only when the actual selected vehicle's material owner
/// has an installed projected-print path. No fabricated saved/display attestation.
@MainActor enum NativeGarageVinylRoute {
    enum Failure: Error { case parentGone, vehicleUnavailable, unavailableOwner }
    struct Owner {
        let vehicleID: Int
        let isInstalled: @MainActor () -> Bool
        let preview: @MainActor (VinylPreview, CGImage?) throws -> Void
        let displayed: @MainActor (VinylPreview) -> Bool
        let restore: @MainActor (VinylRecord) throws -> Void
    }

    static func opener(parent: UIViewController, directory: URL,
                       actualVehicleID: @escaping @MainActor ()->Int?,
                       owner: Owner,
                       didClose: @escaping (NativeGarageRouteCoordinator.Route)->Void)
         -> NativeGarageRouteCoordinator.Open {
        { [weak parent] _, routeCurrent, done in
            guard let parent else { throw Failure.parentGone }
            guard let vehicleID = actualVehicleID(), vehicleID == owner.vehicleID else {throw Failure.vehicleUnavailable}
            let isCurrent: @MainActor () -> Bool = {routeCurrent() && actualVehicleID() == vehicleID && owner.isInstalled()}
            guard isCurrent() else {throw Failure.unavailableOwner}
            let controller = try NativeVinylBoardController.open(in:parent,vehicleID:vehicleID,
              store:VinylFileStore(directory:directory),isCurrent:isCurrent,preview:owner.preview,
              displayed:owner.displayed,restore:owner.restore,finish:{_ in if done(){didClose(.vinyl)}})
            return .init(cancel:{try controller.cancelAndClose()},abandonDestroyedScene:{controller.retire()})
        }
    }
}
