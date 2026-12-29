import Foundation

/// Single route owner for the existing native garage. No app, renderer, physics
/// or presentation receipt originates here. The Stage must inject its real
/// paused/foreground ownership check and use this entry for *all* garage routes.
@MainActor final class NativeGarageRouteCoordinator {
    enum Route: String, CaseIterable, Hashable, Sendable {
        case vehicles, body, finish, vinyl, nitro, workshop, savedSetups
        var title: String {
            switch self {
            case .vehicles: return "Cars"
            case .body: return "Body"
            case .finish: return "Paint & rims"
            case .vinyl: return "Vinyl"
            case .nitro: return "Nitro"
            case .workshop: return "Workshop"
            case .savedSetups: return "Saved setups"
            }
        }
    }
    enum Refusal: Error, Equatable { case inactive, busy, retired, unregistered, openFinished, closeNotConfirmed }
    struct Ticket: Equatable, Sendable {
        let owner: UUID
        let ordinal: UInt64
        let route: Route
    }
    struct Editor {
        /// Must complete rollback or throw. Does not fabricate completion.
        let cancel: @MainActor () throws -> Void
        /// Only after actual Stage destruction (never as a replacement for Back).
        let abandonDestroyedScene: @MainActor () throws -> Void
    }
    typealias Open = @MainActor (Ticket, @escaping @MainActor () -> Bool, @escaping @MainActor () -> Bool) throws -> Editor
    private let owner = UUID()
    private let editable: @MainActor () -> Bool
    private let openers: [Route: Open]
    private(set) var current: Ticket?
    private var editor: Editor?
    private var ordinal: UInt64 = 0
    private var retired = false
    private var transitioning = false
    private var pendingClose: Ticket?
    private var closeAcknowledged = false
    init(editable: @escaping @MainActor () -> Bool, openers: [Route: Open]) {
        self.editable = editable; self.openers = openers
    }
    var routes: [Route] { Route.allCases.filter { openers[$0] != nil } }
    var canOpen: Bool { !retired && !transitioning && current == nil && editable() }
    func isCurrent(_ ticket: Ticket) -> Bool { !retired && current == ticket && editable() }

    @discardableResult func open(_ route: Route) throws -> Ticket {
        guard !retired else { throw Refusal.retired }
        guard !transitioning, current == nil else { throw Refusal.busy }
        guard editable() else { throw Refusal.inactive }
        guard let opener = openers[route] else { throw Refusal.unregistered }
        guard ordinal < UInt64.max else { throw Refusal.retired }
        ordinal += 1
        let requested = Ticket(owner: owner, ordinal: ordinal, route: route)
        current = requested; transitioning = true
        defer { transitioning = false }
        do {
            let opened = try opener(requested, { [weak self] in self?.isCurrent(requested) == true },
                                    { [weak self] in self?.finished(requested) == true })
            // Some real controllers can finish during construction. Do not retain
            // a closed one or let a stale callback release a subsequent editor.
            guard current == requested else { throw Refusal.openFinished }
            editor = opened
            return requested
        } catch {
            if current == requested { current = nil; editor = nil }
            throw error
        }
    }

    /// Completion is a route-lifetime receipt, not a frame or saved-effect
    /// receipt. Called by the exact editor only after its own successful close.
    @discardableResult func finished(_ ticket: Ticket) -> Bool {
        guard !retired, current == ticket else { return false }
        if pendingClose == ticket {
            guard !closeAcknowledged else { return false }
            closeAcknowledged = true
        } else {
            current = nil; editor = nil
        }
        return true
    }

    func cancelAndClose() throws {
        guard !retired else { throw Refusal.retired }
        guard !transitioning else { throw Refusal.busy }
        guard let ticket = current else { return }
        guard let editor else { throw Refusal.busy }
        transitioning = true; pendingClose = ticket; closeAcknowledged = false
        defer { transitioning = false; pendingClose = nil; closeAcknowledged = false }
        // A failed rollback keeps the route exclusively held. Even after loss
        // of editability, Back may ask the real owner to roll back.
        try editor.cancel()
        guard closeAcknowledged else { throw Refusal.closeNotConfirmed }
        current = nil; self.editor = nil
    }

    func abandonDestroyedScene() throws {
        guard !transitioning else { throw Refusal.busy }
        if retired { return }
        retired = true
        let abandoned = editor
        current = nil; editor = nil
        try abandoned?.abandonDestroyedScene()
    }
}
