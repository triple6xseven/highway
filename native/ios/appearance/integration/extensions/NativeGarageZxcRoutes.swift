import UIKit

/// Bind the previously qualified real ZXC appearance host to the same route
/// coordinator used by the new editors. Existing host continues to own all
/// visual preview/receipt checking; this adapter handles route lifetime only.
@MainActor enum NativeGarageZxcRoutes {
    enum Failure: Error { case parentGone, hostGone }
    static func openers(parent: UIViewController, host: ZxcNativeGarageHost,
                        inspectYaw: @escaping (Double)->Void,
                        didClose: @escaping (NativeGarageRouteCoordinator.Route)->Void,
                        didRefuse: @escaping (Error)->Void)
        -> [NativeGarageRouteCoordinator.Route:NativeGarageRouteCoordinator.Open] {
        let body: NativeGarageRouteCoordinator.Open = { [weak parent, weak host] _, isCurrent, done in
            guard isCurrent() else { throw NativeGarageRouteCoordinator.Refusal.inactive }
            guard let parent else { throw Failure.parentGone }
            guard let host else { throw Failure.hostGone }
            let controller = try host.open(in: parent, inspectYaw: inspectYaw, didFinish: { _ in
                if done() { didClose(.body) }
            }, didRefuse: didRefuse)
            return .init(cancel: { try controller.cancelAndClose() },
                         abandonDestroyedScene: { try host.abandonDestroyedScene() })
        }
        let finish: NativeGarageRouteCoordinator.Open = { [weak parent, weak host] _, isCurrent, done in
            guard isCurrent() else { throw NativeGarageRouteCoordinator.Refusal.inactive }
            guard let parent else { throw Failure.parentGone }
            guard let host else { throw Failure.hostGone }
            let controller = try host.openFinish(in: parent, didFinish: { _ in
                if done() { didClose(.finish) }
            }, didRefuse: didRefuse)
            return .init(cancel: { try controller.cancelAndClose() },
                         abandonDestroyedScene: { try host.abandonDestroyedScene() })
        }
        let workshop: NativeGarageRouteCoordinator.Open = { [weak parent, weak host] _, isCurrent, done in
            guard isCurrent() else { throw NativeGarageRouteCoordinator.Refusal.inactive }
            guard let parent else { throw Failure.parentGone }
            guard let host else { throw Failure.hostGone }
            let controller = try host.openTuning(in: parent, isCurrent:isCurrent, didFinish: { _ in
                if done() { didClose(.workshop) }
            }, didRefuse: didRefuse)
            return .init(cancel: { try controller.cancelAndClose() },
                         abandonDestroyedScene: { try host.abandonDestroyedScene() })
        }
        return [.body:body,.finish:finish,.workshop:workshop]
    }
}
