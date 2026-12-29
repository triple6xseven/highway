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

@main @MainActor enum ZxcSelectionHostChecks {
    struct Failure:Error {let message:String}
    static func check(_ yes:@autoclosure ()->Bool,_ message:String)throws {if !yes(){throw Failure(message:message)}}
    static func permutations(_ ids:[Int])->[[Int]] {
        if ids.isEmpty{return [[]]}
        return ids.flatMap{i in permutations(ids.filter{$0 != i}).map{[i]+$0}}
    }
    static func main()throws {
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let a=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let b=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.fitting(1,at:.wing))
        let first=ZxcAccessoryKitStore("revision-A"),second=ZxcAccessoryKitStore("revision-B")
        var accepted=0,stale=0,orders=0
        // Every completion permutation across A/B/A/B and A/B/A/A;
        // the latest request wins even when payload codes are identical.
        for wants in [[a,b,a,b],[a,b,a,a]] {
            for order in permutations([0,1,2,3]) {
                let owner=try ZxcAppearanceSelectionOwner(store:first,initial:stock,projectedPixels:1000)
                guard let initial=owner.capture()else{throw Failure(message:"initial")}
                var ready=[ZxcAppearanceSelectionOwner.PreparedSelection]()
                for selected in wants {
                    let r=try owner.request(selected,store:first)
                    guard let result=try owner.prepare(r,projectedPixels:1000)else{throw Failure(message:"prepare")}
                    ready.append(result)
                }
                for i in order {
                    let result=try owner.commit(ready[i])
                    if i==3 {try check(result?.prepared.descriptor==wants[3] && result?.generation==4,"latest result denied");accepted+=1}
                    else {try check(result==nil,"older result accepted");stale+=1}
                }
                try check(owner.capture()?.generation==4 && !owner.accepts(initial),"final generation")
                orders+=1
            }
        }
        try check(orders==48 && accepted==48 && stale==144,"permutation coverage")

        let owner=try ZxcAppearanceSelectionOwner(store:first,initial:stock,projectedPixels:1000)
        let old=try owner.request(a,store:first),latest=try owner.request(b,store:first)
        let before=first.prepareCount
        let absent=try owner.prepare(old,projectedPixels:1000)
        try check(absent==nil && first.prepareCount==before,"stale request did I/O")
        first.failNext=true
        do {
            _=try owner.prepare(latest,projectedPixels:1000);throw Failure(message:"fixture failure accepted")
        }catch ZxcAccessoryKitStore.Failure.intentionallyFailed {}
        try check(owner.capture()?.prepared.descriptor==stock,"failed preparation replaced stock")
        let cancelled=try owner.cancel(latest)
        let cancelledResult=try owner.prepare(latest,projectedPixels:1000)
        try check(cancelled && cancelledResult==nil,"cancelled selection")
        let valid=try owner.request(a,store:first)
        guard let result=try owner.prepare(valid,projectedPixels:1000),let active=try owner.commit(result)else{throw Failure(message:"valid result")}
        let other=try ZxcAppearanceSelectionOwner(store:second,initial:stock,projectedPixels:1000)
        let foreign=try other.request(b,store:second)
        guard let wrong=try other.prepare(foreign,projectedPixels:1000)else{throw Failure(message:"foreign result")}
        let rejected=try owner.commit(wrong)
        try check(rejected==nil && owner.accepts(active),"foreign result changed active")
        let reentrant=try owner.withAccepted(active){_,_ -> Bool in
            do{_=try owner.request(b,store:first);throw Failure(message:"reentrant request")}catch ZxcAppearanceSelectionOwner.Failure.nestedFrame{}
            do{try owner.retire();throw Failure(message:"reentrant retire")}catch ZxcAppearanceSelectionOwner.Failure.nestedFrame{}
            return true
        }
        try check(reentrant==true && owner.accepts(active),"reentrant refusal")
        try owner.retire()
        try check(owner.capture()==nil && !owner.accepts(active),"retired")

        // Pure ARC witness of retention, not a Metal completion: an old
        // snapshot lets the actual stage hold old resources until its real
        // terminal command receipt. GPU fixture uses an actual command.
        var oldStore:ZxcAccessoryKitStore?=ZxcAccessoryKitStore("old")
        weak var retained:ZxcAccessoryKitStore?=oldStore
        let live=try ZxcAppearanceSelectionOwner(store:oldStore!,initial:a,projectedPixels:1000)
        var oldSnapshot=live.capture()
        let revision=try live.request(a,store:second)
        guard let newResult=try live.prepare(revision,projectedPixels:1000),
              let newSnapshot=try live.commit(newResult)else{throw Failure(message:"revision commit")}
        oldStore=nil
        try check(retained != nil && !live.accepts(oldSnapshot!) && live.accepts(newSnapshot),"old snapshot retention")
        oldSnapshot=nil
        try check(retained==nil,"old store not released by last snapshot")
        let factory=try NativeVehicleFinish.stock(vehicleID:31)
        let colorA=try factory.custom(0xa14aff).selectingRim(2),colorB=try factory.selectingPaint(3)
        let colorOwner=try ZxcAppearanceSelectionOwner(store:first,initial:a,projectedPixels:512)
        let beforeColor=first.prepareCount
        let t1=try colorOwner.request(a,store:first,finish:colorA)
        guard let p1=try colorOwner.prepare(t1,projectedPixels:512),let s1=try colorOwner.commit(p1)else{throw Failure(message:"color A")}
        let t2=try colorOwner.request(a,store:first,finish:colorB)
        guard let p2=try colorOwner.prepare(t2,projectedPixels:512),let s2=try colorOwner.commit(p2)else{throw Failure(message:"color B")}
        let t3=try colorOwner.request(a,store:first,finish:colorA)
        guard let p3=try colorOwner.prepare(t3,projectedPixels:512),let s3=try colorOwner.commit(p3)else{throw Failure(message:"color A again")}
        try check(first.prepareCount==beforeColor && !colorOwner.accepts(s1) && !colorOwner.accepts(s2) && colorOwner.accepts(s3),"color-only prepared geometry or stale ABA")
        let expectedColors=try colorA.preparedColors()
        try check(s3.finish==colorA && s3.colors==expectedColors && s3.prepared.descriptor==a,"combined appearance")
        let unsupported=try colorOwner.request(a,store:first,finish:colorA.togglingStripe())
        do{_=try colorOwner.prepare(unsupported,projectedPixels:512);throw Failure(message:"stripe admitted")}catch NativeVehicleFinish.Failure.unsupportedStripe{}
        try check(first.prepareCount==beforeColor && colorOwner.accepts(s3),"unsupported color changed mesh or current")
        let changedBody=try colorOwner.request(b,store:first)
        guard let bodyReady=try colorOwner.prepare(changedBody,projectedPixels:512),let body=try colorOwner.commit(bodyReady)else{throw Failure(message:"body after finish")}
        try check(body.finish==colorA && body.colors==expectedColors && body.prepared.descriptor==b && first.prepareCount==beforeColor+1,"body reset finish")
        print("NATIVE_ZXC_COLOR_OWNER_PASS colorOnlyPrepareCalls=0 staleColorABA=0 unsupportedStripe=1 bodyPreservedFinish=1 (host fixture, not Metal)")
        print("NATIVE_ZXC_SELECTION_HOST_PASS permutations=\(orders) accepted=\(accepted) stale=\(stale) failedPreserved=1 foreign=0 reentrant=0 oldSnapshotRetained=1 (not GPU execution)")
    }
}
