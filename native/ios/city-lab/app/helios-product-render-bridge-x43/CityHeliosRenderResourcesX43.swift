import Foundation

/// Authenticated native resource owners (not a source tape, pose, expected
/// frame or resource-readiness flag). This structural source pass cannot
/// mint material, collision, appearance or shared-render authority.
struct CityHeliosRenderResourcesX43 {
    let terrain:CityTerrainVisualResource
    let world:CityAdvancedChaseWorld
    let facades:CityHeliosFacadeSupplement
    let skyline:CitySkylineVisualResources
    let palms:CityAdvancedPalmCatalogue
}

enum CityHeliosRenderFailureX43:Error,Equatable {
    case stale,scope,sourceDiscontinuity,typedMaterialUnavailable,productBlocked,invalidSharedReceipt,drawableUnavailable,encoderUnavailable
}

/// Concrete target-acquisition preflight used by the existing X35 Stage
/// drawable owner in the disposable product graph. Never opens an encoder
/// or commits a command. A nil/stale target is terminal for the already
/// claimed frame, never retried from that frame.
@MainActor enum CityHeliosTargetAttemptX43 {
    static func acquire<T>(current:()->Bool,next:()throws->T?)throws->T {
        guard current() else{throw CityHeliosRenderFailureX43.stale}
        guard let target=try next()else{throw CityHeliosRenderFailureX43.drawableUnavailable}
        guard current() else{throw CityHeliosRenderFailureX43.stale}
        return target
    }
}
