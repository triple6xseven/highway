import Foundation

private struct Oracle:Decodable {
    let version:Int
    let menuRows:[NativeSoloMenuRow],worlds:[NativeSoloWorldRow],directions:[NativeSoloDirectionRow]
    let objectives:[NativeSoloObjectiveRow],rides:[NativeSoloHangarRow],academy:[NativeSoloAcademyRow],routes:[NativeSoloRouteRow]
}
@main struct SoloLaunchChecks {
    @MainActor static func main()throws {
        let source=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var accepted=0,refused=0
        func check(_ value:@autoclosure ()->Bool,_ message:String){precondition(value(),message);accepted+=1}
        func reject(_ reason:NativeSoloLaunchFault,_ work:()throws->Void){
            do {try work();fatalError("Expected \(reason)")}catch let e as NativeSoloLaunchFault {precondition(e==reason,"\(e) != \(reason)");refused+=1}catch{fatalError("\(error)")}
        }
        check(source.version==NativeSoloLaunchSource.routeVersion,"mountain version")
        check(source.menuRows==NativeSoloLaunchSource.menuRows,"original menu order/labels")
        check(source.worlds==NativeSoloLaunchSource.worlds,"original world names")
        check(source.directions==NativeSoloLaunchSource.directions,"directions")
        check(source.objectives==NativeSoloLaunchSource.objectives,"mountain objective IDs and copy")
        check(source.rides==NativeSoloLaunchSource.rides,"hangar IDs and instructions")
        check(source.academy==NativeSoloLaunchSource.academy,"8 original lessons")
        check(source.routes==NativeSoloLaunchSource.routes,"all polylines, layouts, drops, original route order")
        check(source.routes.count==17&&Set(source.routes.map(\.pose)).count==17&&Set(source.routes.map(\.replay)).count==17,"distinct route wire identities")
        check(source.routes[15].layout==3&&source.routes[15].pose==17&&source.routes[15].replay==20&&source.routes[16].pose==15&&source.routes[16].replay==18,"Eclipse/Bassline append-only identities")
        check(source.routes[15].branches.count==6&&Set(source.routes[15].branches.map(\.name))==Set(["Gothic","Neon","Astral"]),"Eclipse source branches")
        for route in source.routes {
            check(route.lengthMetres==2400&&route.dropMetres>0&&route.line.split(separator:" ").count>3,"valid route data")
            for dir in NativeSoloDirection.allCases {
                let a=try NativeSoloPassChoice(index:route.index,layout:route.layout,direction:dir.rawValue)
                check(a.row==route && a.direction==dir,"exact standalone route/direction")
                let all=[NativeSoloChoice.downhill(a)]+NativeSoloObjective.allCases.map{.mountainTrials(a,$0)}
                for choice in all {
                    let loaded=try NativeSoloLaunchCatalog.lookup(stableID:choice.stableID)
                    check(loaded==choice,"no aliases/fallbacks for passes")
                }
            }
            reject(.invalidRoute){_=try NativeSoloPassChoice(index:route.index,layout:route.layout+1,direction:1)}
            if let old=route.previousLayout{reject(.invalidRoute){_=try NativeSoloPassChoice(index:route.index,layout:old,direction:1)}}
        }
        let choices=NativeSoloLaunchCatalog.choices
        check(choices.count==159&&Set(choices).count==159&&Set(choices.map(\.stableID)).count==159,"159 exact launch choices")
        check(NativeSoloLaunchCatalog.recommendedVehicleID==31,"ZXC first")
        for c in choices {let v=try NativeSoloLaunchCatalog.lookup(stableID:c.stableID);check(v==c&&c.valid,"catalog lookup")}
        for i in [-1,17,Int.max]{reject(.invalidRoute){_=try NativeSoloPassChoice(index:i,layout:1,direction:1)}}
        for d in [-2,0,2,Int.min]{reject(.invalidRoute){_=try NativeSoloPassChoice(index:0,layout:1,direction:d)}}
        for s in ["downhill/0/layout2/1","downhill/00/layout1/1","downhill/0/layout1/0","downhill/0/layout1/1/attack","tougeEvents/0/layout1/1","testFleet/0","explore/8","Arcade/isles","arcade/false","city/","city\n",String(repeating:"a",count:100)]{reject(.unknownChoice){_=try NativeSoloLaunchCatalog.lookup(stableID:s)}}
        let owner=UUID(),other=UUID(),sha=String(repeating:"a",count:40),alternate=String(repeating:"b",count:40)
        let driver=try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.clear,configuration:UUID())
        let noob=try NativeSoloDriver(vehicleID:31,handling:.noobies,weather:.clear,configuration:UUID())
        let otherCar=try NativeSoloDriver(vehicleID:1,handling:.sport,weather:.clear,configuration:UUID())
        let wet=try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.rain,configuration:UUID())
        reject(.invalidDriver){_=try NativeSoloDriver(vehicleID:33,handling:.sport,weather:.clear,configuration:UUID())}
        let canyon=NativeSoloChoice.downhill(try .init(index:0,layout:1,direction:1))
        let uphill=NativeSoloChoice.downhill(try .init(index:0,layout:1,direction:-1))
        let another=NativeSoloChoice.downhill(try .init(index:15,layout:3,direction:1))
        let original:[NativeSoloChoice:NativeSoloLaunchSnapshot.Qualification]=[canyon:.restrictedCanyonPractice,.city:.boundedCityPreview]
        typealias Snapshot=NativeSoloLaunchSnapshot
        func snap(_ revision:UInt64,_ offers:[NativeSoloChoice:Snapshot.Qualification]=[:],_ d:NativeSoloDriver?=nil,_ id:UUID?=nil,_ source:String?=nil)throws->Snapshot{
            try .init(scope:.init(owner:id ?? owner,revision:revision),sourceRevision:source ?? sha,driver:d ?? driver,offers:offers)
        }
        for c in [uphill,another,.highway(.isles),.city,.mountainTrials(try .init(index:0,layout:1,direction:1),.practice)] {reject(.invalidSnapshot){_=try snap(1,[c:.restrictedCanyonPractice])}}
        for d in [noob,wet,otherCar] {reject(.invalidSnapshot){_=try snap(1,original,d)}}
        reject(.invalidSnapshot){_=try snap(1,[.academy(lesson:-1):.qualifiedSolo])}
        reject(.invalidSnapshot){_=try snap(1,[canyon:.boundedCityPreview])}
        reject(.invalidSnapshot){_=try snap(1,original,nil,nil,"not-a-sha")}

        var current:Snapshot?=try snap(1), admits:[NativeSoloLaunchRequest]=[], admitResult=NativeSoloLaunchGate.Disposition.acceptedForPreparation
        var gate:NativeSoloLaunchGate!
        gate=NativeSoloLaunchGate(owner:owner,currentSnapshot:{current},admit:{ req in
            admits.append(req)
            check(gate.present()==nil,"cannot observe/reenter partial admission")
            reject(.busy){_=try gate.request(req.choice,from:req.snapshot)}
            return admitResult
        })
        let noOffers=gate.present()!
        for c in choices {reject(.unavailable){_=try gate.request(c,from:noOffers)}}
        check(admits.isEmpty,"inventory is not capability")
        current=try snap(2,original)
        let shown=gate.present()!
        for c in choices where c != canyon && c != .city {reject(.unavailable){_=try gate.request(c,from:shown)}}
        reject(.staleOwner){_=try gate.request(canyon,from:noOffers)}
        let result=try gate.request(canyon,from:shown)
        check(result == .acceptedForPreparation && admits.count==1 && admits[0].snapshot==shown && admits[0].choice==canyon && admits[0].qualification == .restrictedCanyonPractice,"exact immutable request")
        reject(.alreadyRequested){_=try gate.request(.city,from:shown)}
        check(gate.present()==nil,"consumed snapshot cannot rearm")
        current=try snap(3,original)
        let city=gate.present()!
        admitResult = .refused
        let declined=try gate.request(.city,from:city)
        check(declined == .refused && admits.count==2,"owner refusal is not installed")
        reject(.alreadyRequested){_=try gate.request(canyon,from:city)}

        current=try snap(4,original);let beforeBackground=gate.present()!
        current=nil;check(gate.present()==nil,"background removes availability")
        current=beforeBackground
        reject(.staleOwner){_=try gate.request(canyon,from:beforeBackground)}
        current=try snap(5,original);let beforeInvisible=gate.present()!
        gate.invalidatePresentation() // no present() while temporarily invisible
        reject(.staleOwner){_=try gate.request(canyon,from:beforeInvisible)}
        current=try snap(6,original);let beforeReconfiguration=gate.present()!
        let driver2=try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.clear,configuration:UUID())
        current=try snap(6,original,driver2) // ABA attempt with unchanged revision
        reject(.staleOwner){_=try gate.request(canyon,from:beforeReconfiguration)}
        current=try snap(7,original,driver2);let exact=gate.present()!
        reject(.staleOwner){_=try gate.request(canyon,from:beforeReconfiguration)}
        current=try snap(8,original,driver2,other)
        reject(.staleOwner){_=try gate.request(canyon,from:exact)}
        current=try snap(8,original,driver2,nil,alternate)
        reject(.staleOwner){_=try gate.request(canyon,from:exact)}
        current=try snap(8,original,driver2);let fresh=gate.present()!
        current=try snap(7,original,driver2)
        reject(.staleOwner){_=try gate.request(canyon,from:fresh)}
        current=try snap(9,original,driver2);let final=gate.present()!
        gate.retire();check(gate.present()==nil,"retired owner cannot resurrect")
        reject(.retired){_=try gate.request(canyon,from:final)}
        check(admits.count==2,"all stale/unsupported requests had no effect")
        print("NATIVE_SOLO_LAUNCH_PASS acceptedChecks=\(accepted) refusedChecks=\(refused) originalChoices=\(choices.count) originalRoutes=17 directions=34 trialSelections=102 ownerAdmissions=2 staleAdmissions=0 installedStages=0")
    }
}
