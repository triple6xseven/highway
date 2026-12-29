import UIKit

/// These additional routes operate on the exact selected/installed vehicle
/// chosen by the actual Stage. None switches the car or installs physics.
@MainActor enum NativeGarageExtraRoutes {
    enum Failure: Error { case parentGone, vehicleUnavailable }
    @MainActor private final class Child {
        weak var controller: UIViewController?
        func detach() {
            guard let c = controller, c.parent != nil else { return }
            c.willMove(toParent:nil); c.view.removeFromSuperview(); c.removeFromParent()
        }
        func mount(_ c: UIViewController, on parent: UIViewController) {
            controller = c; parent.addChild(c)
            let panel = c.view!; parent.view.addSubview(panel)
            panel.translatesAutoresizingMaskIntoConstraints = false
            let safe = parent.view.safeAreaLayoutGuide
            NSLayoutConstraint.activate([panel.leadingAnchor.constraint(equalTo:safe.leadingAnchor),
              panel.trailingAnchor.constraint(equalTo:safe.trailingAnchor),
              panel.topAnchor.constraint(equalTo:safe.topAnchor),panel.bottomAnchor.constraint(equalTo:safe.bottomAnchor)])
            c.didMove(toParent:parent)
        }
    }

    static func openers(parent: UIViewController, directory: URL,
                        actualVehicleID: @escaping @MainActor ()->Int?,
                        didClose: @escaping (NativeGarageRouteCoordinator.Route)->Void,
                        didRefuse: @escaping (Error)->Void)
         -> [NativeGarageRouteCoordinator.Route:NativeGarageRouteCoordinator.Open] {
        let collection: NativeGarageRouteCoordinator.Open = { [weak parent] _, isCurrent, done in
            guard let parent else { throw Failure.parentGone }
            let controller = try NativeGarageCatalogController.open(in: parent,
                store: NativeGarageVehiclePreferenceStore(directory:directory), isCurrent:isCurrent,
                didFinish:{_ in if done() { didClose(.vehicles) }}, didRefuse:didRefuse)
            return .init(cancel:{controller.cancelAndClose()}, abandonDestroyedScene:{controller.cancelAndClose()})
        }
        let setups: NativeGarageRouteCoordinator.Open = { [weak parent] _, isCurrent, done in
            guard let parent else { throw Failure.parentGone }
            guard let vehicleID = actualVehicleID() else { throw Failure.vehicleUnavailable }
            let controller = try NativeGarageSetupShelfController.attach(to:parent,vehicleID:vehicleID,
                shelf:NativeGarageSetupShelf(directory:directory,tuning:NativeGarageTuningFileStore(directory:directory)),
                isCurrent:{isCurrent() && actualVehicleID() == vehicleID},
                didClose:{if done(){didClose(.savedSetups)}})
            return .init(cancel:{controller.close()}, abandonDestroyedScene:{controller.close()})
        }
        let nitro: NativeGarageRouteCoordinator.Open = { [weak parent] _, isCurrent, done in
            guard let parent else { throw Failure.parentGone }
            guard let vehicleID = actualVehicleID() else { throw Failure.vehicleUnavailable }
            let session = try NativeNitroGarage(store:NativeNitroStore(directory:directory),vehicleID:vehicleID)
            let mounted = Child()
            // No audition is manufactured. The owner's future audited real
            // audio/visual audition can be supplied in a separate adapter.
            let controller = NativeNitroBoardController(session:session,audition:nil,
                isCurrent:{isCurrent() && actualVehicleID() == vehicleID},onClose:{_ in
                    mounted.detach(); if done(){didClose(.nitro)}
                })
            mounted.mount(controller,on:parent)
            return .init(cancel:{controller.cancelAndClose()},abandonDestroyedScene:{controller.retire();mounted.detach()})
        }
        return [.vehicles:collection,.savedSetups:setups,.nitro:nitro]
    }
}
