import Foundation
@main @MainActor enum GarageMenuChecks {
    static func main()throws {
        var count=0
        func check(_ v:Bool){precondition(v);count+=1}
        let sha=String(repeating:"a",count:40)
        let build=NativeEditionBuild(version:"0.1.15",build:"46",canyonSource:sha,citySource:sha)!
        for i in 0..<128 {
            let owner=NativeModeSwitchOwner()
            var pub=NativeSoloEditionMenuPublication(build:build),other=NativeSoloEditionMenuPublication(build:build)
            check(pub.publish(eligible:true,owner:owner));check(other.publish(eligible:true,owner:owner))
            let first=pub.current(eligible:true,owner:owner)!,foreign=other.current(eligible:true,owner:owner)!
            check(first.offers.count==3 && NativeSoloLaunchCatalog.choices.count==160)
            check(pub.admitGarage(foreign,eligible:true,owner:owner).isEmpty)
            check(pub.admitGarage(first,eligible:false,owner:owner).isEmpty)
            pub.revoke();check(pub.publish(eligible:true,owner:owner))
            let exact=pub.current(eligible:true,owner:owner)!
            check(pub.admitGarage(first,eligible:true,owner:owner).isEmpty)
            let effects=pub.admitGarage(exact,eligible:true,owner:owner)
            guard effects.count==1,case .prepare(let lease)=effects[0]else{fatalError("real garage lease")}
            check(lease.mode == .city && owner.heldLease==lease && owner.permitsPreparation(lease))
            check(pub.admitGarage(exact,eligible:true,owner:owner).isEmpty)
            check(other.admitGarage(foreign,eligible:true,owner:owner).isEmpty)
            check(owner.prepared(lease,result:.installed).isEmpty && owner.acceptsInteraction(lease))
            guard case .retire(let ticket,false)=owner.returnToMenu(lease).first else{fatalError("real retirement")}
            check(!pub.publish(eligible:true,owner:owner))
            let evidence=NativeEditionDrainEvidence(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:i%2==0,ownedResourcesReleased:true)
            let after=owner.retired(ticket,result:.drained(evidence))
            if evidence.complete {
                check(after==[.showMenu] && owner.heldLease==nil)
                check(pub.publish(eligible:true,owner:owner))
                check(pub.admitGarage(exact,eligible:true,owner:owner).isEmpty)
            }else{
                check(after.isEmpty && owner.heldLease==lease)
                check(!pub.publish(eligible:true,owner:owner))
            }
            var intent=NativeGarageMenuEntry()
            check(!intent.dedicated && !intent.begin() && !intent.displayed(eligible:true))
            check(intent.request() && intent.dedicated && !intent.request())
            if i%4==0 {
                intent.cancel();check(!intent.begin() && !intent.displayed(eligible:true))
            }else{
                check(intent.begin() && !intent.begin())
                if i%4==1{intent.cancel();check(!intent.displayed(eligible:true))}
                else if i%4==2{check(!intent.displayed(eligible:false) && !intent.displayed(eligible:true))}
                else {check(intent.displayed(eligible:true));check(!intent.displayed(eligible:true));check(intent.phase == .delivered)}
            }
            check(intent.dedicated)
        }
        print("ASHLEY_GARAGE_MENU_ENTRY_PASS checks=\(count) sameCityLease=true staleRefused=true realDrainGate=true threeDriveOffers=true noUIKit=true")
    }
}
