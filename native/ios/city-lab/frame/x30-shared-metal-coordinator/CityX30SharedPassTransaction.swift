import Foundation

/// Same coordinator owns the only pass; this is a source-independent ordering
/// seam, not a Metal device, live session, or presentation receipt.
enum CityX30SharedPassFailure: Error, Equatable { case stale,invalidCount,invalidTarget,allocation,alreadyEncoded }
struct CityX30SharedPassCounts: Equatable {
    let terrain, movingTraffic, streetOpaque, streetGlow: Int
}

@MainActor enum CityX30SharedPassTransaction {
    /// All preflight is required before opening the shared pass. There is one
    /// open, at most one close, and no submit. A thrown layer or stale source
    /// means the caller MUST discard its entirely private command buffer.
    static func encode<E>(current: () -> Bool, preflight: () throws -> Void,
                          open: () throws -> E, close: (E) -> Void,
                          terrain: (E) throws -> Int, movingTraffic: (E) throws -> Int,
                          streetOpaque: (E) throws -> Int, streetGlow: (E) throws -> Int) throws -> CityX30SharedPassCounts {
        guard current() else { throw CityX30SharedPassFailure.stale }
        try preflight()
        guard current() else { throw CityX30SharedPassFailure.stale }
        let encoder = try open()
        defer { close(encoder) }
        func valid(_ count: Int) throws -> Int {
            guard count >= 0 else { throw CityX30SharedPassFailure.invalidCount }
            guard current() else { throw CityX30SharedPassFailure.stale }
            return count
        }
        // Source order: solid terrain, moving traffic, solid streets;
        // additive street glows always last with all opaque depth present.
        guard current() else { throw CityX30SharedPassFailure.stale }
        let a = try valid(terrain(encoder))
        let b = try valid(movingTraffic(encoder))
        let c = try valid(streetOpaque(encoder))
        let d = try valid(streetGlow(encoder))
        return .init(terrain:a,movingTraffic:b,streetOpaque:c,streetGlow:d)
    }
}
