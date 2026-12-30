import Foundation

/// A scene-specific activation callback grants only a bounded opportunity to
/// observe its actual foreground state. An old deferred callback cannot
/// cross resign, background, disconnect, or a fresh scene connection.
struct NativeMenuSceneFocus {
    private(set) var ticket:UUID?
    static let retryDelaysNanoseconds:[UInt64]=[32_000_000,100_000_000,250_000_000,500_000_000]
    mutating func activate()->UUID {
        let id=UUID();ticket=id;return id
    }
    mutating func revoke(){ticket=nil}
    func accepts(_ id:UUID)->Bool{ticket==id}
    func focused(_ id:UUID,sceneActive:Bool)->Bool{accepts(id) && sceneActive}
    static func canInteract(phaseActive:Bool,sceneActive:Bool)->Bool{phaseActive && sceneActive}
}
