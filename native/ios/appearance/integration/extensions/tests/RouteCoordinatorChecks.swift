import Foundation

@main struct RouteCoordinatorChecks {
    @MainActor static func main() throws {
        var editable = true, openings = 0, cancels = 0, abandonments = 0, refuseCancel = true, throwAfterAck = false
        var callback: (@MainActor () -> Bool)?
        var callbacks: [@MainActor () -> Bool] = []
        var router: NativeGarageRouteCoordinator!
        enum TestError: Error { case expected }
        func require(_ value: @autoclosure () -> Bool, _ why: String) { precondition(value(), why) }
        func refuses(_ kind: NativeGarageRouteCoordinator.Refusal, _ operation: () throws -> Void) {
            do { try operation(); fatalError("expected \(kind)") }
            catch let e as NativeGarageRouteCoordinator.Refusal { require(e == kind, "wrong refusal \(e)") }
            catch { fatalError("wrong refusal \(error)") }
        }
        let normal: NativeGarageRouteCoordinator.Open = { ticket, isCurrent, done in
            openings += 1; callback = done; callbacks.append(done)
            require(isCurrent() && !router.canOpen, "reentrant opening")
            refuses(.busy) { _ = try router.open(.body) }
            return .init(cancel: {
                cancels += 1
                if refuseCancel { throw TestError.expected }
                require(done(), "actual completion")
                require(!done(), "no duplicate cancellation acknowledgement")
                if throwAfterAck { throw TestError.expected }
            }, abandonDestroyedScene: { abandonments += 1 })
        }
        router = .init(editable: { editable }, openers: [
            .body: normal, .vinyl: normal, .nitro: normal, .workshop: { _,_,_ in throw TestError.expected },
            .finish: { _,_,done in _ = done(); return .init(cancel: {}, abandonDestroyedScene: {}) },
            .savedSetups: { _,_,_ in .init(cancel: {}, abandonDestroyedScene: { abandonments += 1 }) }
        ])
        require(router.routes == [.body,.finish,.vinyl,.nitro,.workshop,.savedSetups], "stable visible routes")
        refuses(.unregistered) { _ = try router.open(.vehicles) }
        editable = false; refuses(.inactive) { _ = try router.open(.body) }; editable = true
        let body = try router.open(.body); require(router.isCurrent(body), "body current")
        for route in NativeGarageRouteCoordinator.Route.allCases { refuses(.busy) { _ = try router.open(route) } }
        do { try router.cancelAndClose(); fatalError("failed rollback") } catch TestError.expected {}
        require(router.current == body && cancels == 1, "retain failed rollback")
        editable = false; require(!router.isCurrent(body), "scope loss")
        refuseCancel = false; throwAfterAck = true
        do { try router.cancelAndClose(); fatalError("rollback threw after acknowledgement") } catch TestError.expected {}
        require(router.current == body, "failed cancel cannot release after early acknowledgement")
        throwAfterAck = false; try router.cancelAndClose(); require(router.current == nil, "scope loss real cancel")
        editable = true
        let vinyl = try router.open(.vinyl); require(vinyl.ordinal == body.ordinal + 1, "new lease")
        require(!callbacks[0](), "stale close cannot release new route")
        require(router.isCurrent(vinyl), "vinyl still current")
        require(callback?() == true && callback?() == false, "exact once")
        refuses(.openFinished) { _ = try router.open(.finish) }; require(router.canOpen, "sync close releases")
        do { _ = try router.open(.workshop); fatalError("failed open") } catch TestError.expected {}
        require(router.canOpen, "failed open releases")
        let shelf = try router.open(.savedSetups)
        refuses(.closeNotConfirmed) { try router.cancelAndClose() }; require(router.isCurrent(shelf), "unconfirmed close retains")
        try router.abandonDestroyedScene(); require(abandonments == 1, "one destruction")
        try router.abandonDestroyedScene(); require(abandonments == 1, "no duplicate destruction")
        refuses(.retired) { _ = try router.open(.nitro) }
        require(!router.finished(shelf) && !router.canOpen, "retired callback")
        let fresh = NativeGarageRouteCoordinator(editable: { true }, openers: [.body: { _,_,_ in .init(cancel: {}, abandonDestroyedScene: {}) }])
        let other = try fresh.open(.body); require(other.owner != body.owner && !fresh.finished(body), "cross owner refusal")
        print("NATIVE_GARAGE_ROUTE_PASS routes=7 exclusiveRefusals=7 staleClose=0 failedRollbackRetained=1 unconfirmedCloseRetained=1 crossOwner=0 realRenderReceipts=0 openings=\(openings)")
    }
}
