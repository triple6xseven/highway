import Foundation

/// Attempt-bound last terminal render failure, independent of mutable HUD/log
/// notices. Bounded and typed: never stores a raw Error description or path.
struct CityRenderFailureEvidence {
    enum Phase:String, Codable, CaseIterable {
        case baseline, sourceFrame, scenePacket, layerValidation, drawableAcquire
        case drawableContract, commandCreate, encode, identity, submitReceipt
    }
    enum Reason:String, Codable, CaseIterable {
        case facadeView, facadeOther, skylineQuery, skylineOther, skySource, skyOther
        case trafficIncompatible, trafficStale, trafficAllocation, drawableContract
        case stale, scope, sourceDiscontinuity, materialUnavailable, productBlocked
        case invalidReceipt, drawableUnavailable, encoderUnavailable, other
    }
    struct Record:Codable,Equatable {
        let phase:Phase
        let reason:Reason
        let tick,width,height:Int
        let firstFrame:Bool
    }
    private(set) var last:Record?
    mutating func failed(phase:Phase,reason:Reason,tick:Int,width:Int,height:Int,firstFrame:Bool) {
        last = .init(phase:phase,reason:reason,tick:max(0,tick),width:max(0,width),height:max(0,height),firstFrame:firstFrame)
    }
    // Called only after the actual source-bound first presentation permit is
    // consumed successfully by the existing Stage, not upon GPU completion.
    mutating func acceptedFirstPresentation() {last=nil}
    mutating func restarted() {last=nil}
}
