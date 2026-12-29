import Foundation

/// The exact existing mode-switch owner still grants exclusive Stage slots.
/// This publication only describes the currently admitted two destinations.
/// All other original catalogue choices remain visibly unavailable.
@MainActor struct NativeSoloEditionMenuPublication {
    let ownerID=UUID()
    private let build:NativeEditionBuild?
    private var revision:UInt64=0
    private var value:NativeSoloLaunchSnapshot?
    private var retired=false
    init(build:NativeEditionBuild?){self.build=build}
    private func ready(_ eligible:Bool,_ owner:NativeModeSwitchOwner)->Bool {
        !retired && eligible && build != nil && owner.phase == .menu && owner.heldLease==nil && !owner.closeRequested
    }
    /// A new real menu attachment/focus generation renews the driver and
    /// choice authority. Repeated layout/status refreshes do not renew it.
    @discardableResult mutating func publish(eligible:Bool,owner:NativeModeSwitchOwner)->Bool {
        guard ready(eligible,owner),value==nil,revision<UInt64.max,let build else{return false}
        do {
            let pass=try NativeSoloPassChoice(index:0,layout:1,direction:1)
            let driver=try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.clear,configuration:UUID())
            revision+=1
            value=try .init(scope:.init(owner:ownerID,revision:revision),sourceRevision:build.sourceRevision,driver:driver,
                offers:[.city:.boundedCityPreview,.downhill(pass):.restrictedCanyonPractice])
            return true
        }catch{value=nil;return false}
    }
    func current(eligible:Bool,owner:NativeModeSwitchOwner)->NativeSoloLaunchSnapshot? {ready(eligible,owner) ? value:nil}
    mutating func revoke(){value=nil}
    mutating func retire(){retired=true;revoke()}
    /// Accept only a request minted by the actual NativeSoloLaunchGate for
    /// this exact snapshot. Even a forged qualified label or a changed mode
    /// owner cannot cross this boundary. No Stage is constructed here.
    mutating func admit(_ request:NativeSoloLaunchRequest,eligible:Bool,owner:NativeModeSwitchOwner)->[NativeEditionEffect] {
        guard let current=current(eligible:eligible,owner:owner),request.snapshot==current,
              current.offers[request.choice]==request.qualification else{return []}
        let mode:NativeEditionMode
        switch (request.choice,request.qualification) {
        case (.city,.boundedCityPreview):mode = .city
        case let (.downhill(p),.restrictedCanyonPractice) where p.index==0 && p.layout==1 && p.direction == .downhill:mode = .downhill
        default:return []
        }
        let effects=owner.choose(mode)
        guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode==mode else{revoke();return []}
        revoke();return effects
    }
}

/// The already authenticated local package must still agree with the exact
/// selection. A valid but foreign recorded slice is not practice evidence.
enum NativeSoloCanyonPracticeAsset {
    static func matches(_ asset:SliceAsset)->Bool {
        asset.route.id=="canyon" && asset.route.index==0 && asset.route.layout==1 && asset.route.direction==1 &&
        asset.route.length==2400 && asset.vehicle.id==31
    }
}
