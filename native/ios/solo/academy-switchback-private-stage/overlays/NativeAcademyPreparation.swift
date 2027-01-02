import Foundation
/// Exact actual outer menu request and exact existing family lease travel
/// together. No other destination, old menu snapshot or fake Canyon alias.
struct NativeAcademyPreparation:Equatable {
    let lease:NativeEditionLease,lesson:Int
    init?(lease:NativeEditionLease,request:NativeSoloLaunchRequest){
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        guard lease.mode == .academy,request.qualification == .restrictedSwitchbackAcademy,
              request.snapshot.offers[request.choice]==request.qualification,
              case let .academy(index)=request.choice,(0..<8).contains(index) else{return nil}
        self.lease=lease;lesson=index
        #else
        return nil
        #endif
    }
}
