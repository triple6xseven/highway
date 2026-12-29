import Foundation

/// Controller route lifetime. Actual adapter still owns authorization,
/// durable file CAS and the matching GPU/presentation receipts.
struct NativeGarageRouteLifetime {
    enum Phase: Equatable {case closed, opening(UUID), editing(UUID), settling(UUID), revoked(UUID)}
    private(set) var phase:Phase = .closed
    var id:UUID? {
        switch phase {case .closed:return nil;case .opening(let id),.editing(let id),.settling(let id),.revoked(let id):return id}
    }
    var editing:Bool {if case .editing = phase{return true};return false}
    var settling:Bool {if case .settling = phase{return true};return false}
    var revoked:Bool {if case .revoked = phase{return true};return false}
    mutating func begin(_ id:UUID)->Bool {guard phase == .closed else{return false};phase = .opening(id);return true}
    mutating func mounted(_ id:UUID)->Bool {guard phase == .opening(id) else{return false};phase = .editing(id);return true}
    mutating func finish(_ id:UUID)->Bool {
        guard phase == .editing(id) || phase == .opening(id) else{return false};phase = .settling(id);return true
    }
    mutating func close(_ id:UUID,actualReleased:Bool)->Bool {
        guard phase == .settling(id),actualReleased else{return false};phase = .closed;return true
    }
    mutating func notOpened(_ id:UUID)->Bool {guard phase == .opening(id) else{return false};phase = .closed;return true}
    mutating func revoke(_ id:UUID)->Bool {guard self.id==id,!revoked else{return false};phase = .revoked(id);return true}
    mutating func afterActualDrain(_ id:UUID)->Bool {guard self.id==id else{return false};phase = .closed;return true}
}
