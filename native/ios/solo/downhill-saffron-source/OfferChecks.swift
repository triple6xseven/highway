import Foundation
@main @MainActor enum OfferChecks {
    enum Failure:Error {case message(String)}
    static func test(_ ok:Bool,_ what:String)throws{if !ok{throw Failure.message(what)}}
    struct Inventory:Decodable {
        struct Route:Decodable {
            let index,layout,pose,replay:Int;let id,name:String;let downhill,uphill:String;let shared:Bool
        }
        let sourceRevision,sourceTree:String;let sourceMenuRouteCount,sourceDirectionChoices:Int;let routes:[Route]
    }
    static func main()throws{
        let a=CommandLine.arguments,d=try Data(contentsOf:URL(fileURLWithPath:a[1])),inv=try JSONDecoder().decode(Inventory.self,from:d)
        try test(inv.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && inv.sourceMenuRouteCount==17 && inv.sourceDirectionChoices==34,"actual web inventory")
        try test(NativeSoloLaunchSource.routes.count==17 && NativeSoloLaunchCatalog.passes.count==34,"actual catalog counts")
        for (r,n) in zip(inv.routes,NativeSoloLaunchSource.routes) {
            try test(r.index==n.index && r.layout==n.layout && r.id==n.id && r.name==n.name && r.pose==n.pose && r.replay==n.replay && r.shared==n.shared,"source menu mismatch")
            let down=try NativeSoloLaunchCatalog.lookup(stableID:r.downhill),up=try NativeSoloLaunchCatalog.lookup(stableID:r.uphill)
            try test(down.stableID==r.downhill && up.stableID==r.uphill,"original stable launch identities")
        }
        let rev="dc9a18871a5c1e309b51377f7bb41771dbfd0f8b"
        guard let build=NativeEditionBuild(version:"0.1.29",build:"60",canyonSource:rev,citySource:rev)else{throw Failure.message("valid build descriptor")}
        let owner=NativeModeSwitchOwner();var publication=NativeSoloEditionMenuPublication(build:build)
        try test(publication.publish(eligible:true,owner:owner),"actual menu publication")
        let gate=NativeSoloLaunchGate(owner:publication.ownerID,currentSnapshot:{publication.current(eligible:true,owner:owner)},admit:{request in
            let effects=publication.admit(request,eligible:true,owner:owner)
            guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode == .downhill else{return .refused}
            return .acceptedForPreparation
        })
        guard let shown=gate.present() else{throw Failure.message("actual snapshot")}
        let allowed=shown.offers.keys.map(\.stableID).sorted()
        try test(allowed==["city","city/expanded-preview","city/tidal-preview","downhill/0/layout1/1"],"actual offer list")
        let down=try NativeSoloLaunchCatalog.lookup(stableID:"downhill/0/layout1/1")
        try test(shown.offers[down] == .restrictedCanyonPractice && shown.driver.vehicleID==31 && shown.driver.weather == .clear && shown.driver.handling == .sport,"actual admitted driver")
        var rejected=0
        for p in NativeSoloLaunchCatalog.passes {
            let choice=NativeSoloChoice.downhill(p)
            if choice==down{continue}
            try test(shown.offers[choice]==nil,"unexpected original route offer")
            do{_=try gate.request(choice,from:shown);throw Failure.message("unadmitted route requested")}
            catch NativeSoloLaunchFault.unavailable{rejected+=1}
            try test(owner.heldLease==nil && owner.phase == .menu,"rejected request allocated a Stage")
        }
        let saffron=try NativeSoloLaunchCatalog.lookup(stableID:"downhill/1/layout1/1")
        do{_=try NativeSoloLaunchSnapshot(scope:shown.scope,sourceRevision:shown.sourceRevision,driver:shown.driver,offers:[saffron:.restrictedCanyonPractice]);throw Failure.message("forged Canyon qualification for Saffron accepted")}catch NativeSoloLaunchFault.invalidSnapshot{}
        let asset=try SliceAsset.load(from:URL(fileURLWithPath:a[2]))
        try test(NativeSoloCanyonPracticeAsset.matches(asset) && asset.route.id=="canyon" && asset.route.index==0 && asset.route.layout==1 && asset.route.direction==1,"actual donor slice route")
        try test(rejected==33 && owner.heldLease==nil,"incomplete negative offer audit")
        let accepted=try gate.request(down,from:shown)
        try test(accepted == .acceptedForPreparation && owner.heldLease?.mode == .downhill,"actual Canyon intent")
        // Retiring does not start anything; the pure effect only requests prep.
        print("NATIVE60_ORIGINAL_DOWNHILL_AUDIT_PASS routes=17 directionalChoices=34 actualOriginalDownhillOffers=1 all33OthersRefusedBeforeStage=true originalCanyonAsset=true actualOfferIDs=\(allowed) preparedIntentOnly=true actualDevice=false")
    }
}
