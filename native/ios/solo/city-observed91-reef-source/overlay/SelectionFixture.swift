import Foundation

/// Test-only stand-in for the already-separately qualified prepared asset
/// store. The real selection owner is compiled unchanged against this
/// deterministic fixture. No Metal execution is claimed by this host test.
@MainActor
final class ZxcAccessoryKitStore {
    enum Failure:Error {case intentionallyFailed}
    struct Prepared {
        let descriptor:NativeBodyAppearanceDescriptor
        fileprivate let owner:UUID
    }
    private let id=UUID()
    let catalogSHA256:String
    var failNext=false
    private(set) var prepareCount=0
    init(_ catalog:String){catalogSHA256=catalog}
    func prepare(_ descriptor:NativeBodyAppearanceDescriptor,projectedPixels:Double)throws->Prepared {
        if failNext {failNext=false;throw Failure.intentionallyFailed}
        prepareCount+=1
        return .init(descriptor:descriptor,owner:id)
    }
    func owns(_ prepared:Prepared)->Bool {prepared.owner==id}
}


@MainActor enum ZxcX34KitFrame {
    static func supports(_ look:ZxcAppearanceSelectionOwner.Snapshot)->Bool {
        // The X34 product ships this exact catalog, no host B/foreign catalog
        // substitution. Store initialization already verified the full payload.
        look.catalogSHA256=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81" &&
        look.prepared.descriptor.vehicleID==31
    }
}
