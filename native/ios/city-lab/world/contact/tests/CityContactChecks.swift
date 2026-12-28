import Foundation

@main @MainActor enum CityContactChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
    struct Oracle:Decodable {
        struct Floor:Decodable {
            let x,z,altitude:Double,kind:String,id:Int?,y,gx,gz:Double,label:String
        }
        struct Volume:Decodable {
            let x,y,z,margin:Double,hit:Bool,label:String
        }
        struct Wall:Decodable {
            let serial:Int,x,z,altitude,azimuth:Double,candidate,hit:Bool,projectedX,projectedZ,bottom,top:Double,label:String
        }
        struct Coverage:Decodable {
            let floorKinds,wallKinds:[String:Int]
            let railAABBFalse,railDepthWitness,poolClipped,roundedReject,roundedAccept:Int
        }
        let pin,tree:String,constants:[String:String]
        let floor:[Floor],volume:[Volume],wall:[Wall],coverage:Coverage
    }
    nonisolated static func require(_ yes:Bool,_ why:@autoclosure ()->String)throws {
        if !yes{throw Failure(why())}
    }
    static func contactError(_ expected:CityContactError,_ why:String,_ run:()throws->Void)throws {
        do{try run();throw Failure("accepted "+why)}
        catch let e as CityContactError{try require(e==expected,"wrong refusal \(why): \(e)")}
    }
    static func tileError(_ expected:CityTileError,_ why:String,_ run:()throws->Void)throws {
        do{try run();throw Failure("accepted "+why)}
        catch let e as CityTileError{try require(e==expected,"wrong refusal \(why): \(e)")}
    }
    static func source(_ archive:CityTileArchive,_ oracle:Oracle)throws {
        try require(oracle.pin==CityTileGrid.sourceRevision && oracle.tree==CityTileGrid.sourceTree,
                    "actual City source identity")
        try require(oracle.constants==["mouthSlope":"4013496e9b5a2bc8","mouthBase":"3f740423a0000000",
                    "tan15":"3fd126145e9ecd56","diag":"3fe76cf5d0b09955","railThickness":"3ff4f5c28f5c28f6"],
                    "pinned source mouth and polygon scalar words")
        let owner=try CityContactOwner(archive:archive,capacity:4),lease=owner.begin()
        guard let window=try owner.admit(archive.tileIDs,lease:lease)else{throw Failure("authorize actual tile window")}
        var floorCounts=[String:Int](),heightMax=0.0,gradientMax=0.0
        for (i,p) in oracle.floor.enumerated(){
            let f=try owner.floor(x:p.x,z:p.z,altitude:p.altitude,lease:lease)
            let expected:CitySupportKind
            switch p.kind {
            case "terrain":expected = .terrain
            case "solid":expected = .solid(p.id!)
            case "mouthRail":expected = .mouthRail(p.id!)
            case "pool":expected = .pool(p.id!)
            default:throw Failure("unqualified source support")
            }
            heightMax=max(heightMax,abs(f.y-p.y));gradientMax=max(gradientMax,abs(f.gx-p.gx),abs(f.gz-p.gz))
            try require(f.kind==expected && abs(f.y-p.y)<=1e-12 && abs(f.gx-p.gx)<=1e-12 && abs(f.gz-p.gz)<=1e-12,
                        "floor \(i)/\(p.label) x=\(p.x) z=\(p.z) alt=\(p.altitude): native \(f) source \(expected) \(p.y),\(p.gx),\(p.gz)")
            floorCounts[p.kind,default:0]+=1
        }
        try require(floorCounts==oracle.coverage.floorKinds && oracle.floor.count==9244,"actual source support coverage")
        var yes=0,no=0
        for (i,p) in oracle.volume.enumerated(){
            let actual=try owner.insideSolid(x:p.x,y:p.y,z:p.z,margin:p.margin,lease:lease)
            try require(actual==p.hit,"volume \(i)/\(p.label) x=\(p.x) y=\(p.y) z=\(p.z) margin=\(p.margin): native \(actual) source \(p.hit)")
            if actual{yes+=1}else{no+=1}
        }
        try require(oracle.volume.count==12500 && yes>1000 && no>1000,"actual insideSolid witness coverage")
        var hit=0,miss=0,rounded=0,maxProjected=0.0,maxVertical=0.0
        for (i,p) in oracle.wall.enumerated(){
            let candidate=try window.wallCandidateIDs(x:p.x,z:p.z).contains(p.serial)
            try require(candidate==p.candidate,"actual original body-wall broadphase at \(i)")
            let f=try owner.stockWallContact(serial:p.serial,x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,lease:lease)
            try require((f != nil)==p.hit,"wall \(i)/\(p.label) #\(p.serial) x=\(p.x) z=\(p.z) alt=\(p.altitude) yaw=\(p.azimuth): native \(String(describing:f)) source hit=\(p.hit)")
            if let f {
                let delta=max(abs(f.projectedX-p.projectedX),abs(f.projectedZ-p.projectedZ))
                let height=max(abs(f.bottom-p.bottom),abs(f.top-p.top))
                maxProjected=max(maxProjected,delta);maxVertical=max(maxVertical,height)
                try require(f.serial==p.serial && f.depth>0 && f.depth.isFinite && delta<=1e-10 && height<=1e-12,
                            "wall projection \(i)/\(p.label): native \(f.projectedX),\(f.projectedZ),\(f.bottom),\(f.top) source \(p.projectedX),\(p.projectedZ),\(p.bottom),\(p.top)")
                if f.shape == .roundedCorner{rounded+=1}
                hit+=1
            } else {miss+=1}
        }
        try require(oracle.wall.count==11488 && hit==3359 && miss==8129 && rounded>0 &&
                    oracle.coverage.railAABBFalse==210 && oracle.coverage.railDepthWitness==261 &&
                    oracle.coverage.poolClipped==56 && oracle.coverage.roundedAccept==8 && oracle.coverage.roundedReject==8,
                    "discriminating actual source shape/vertical/rounded coverage")
        try require(owner.accepts(window),"pure support/contact changed committed owner")
        print("CITY_FLOOR_SOURCE_PASS samples=\(oracle.floor.count) terrain=\(floorCounts["terrain"]!) pool=\(floorCounts["pool"]!) solid=\(floorCounts["solid"]!) mouthRail=\(floorCounts["mouthRail"]!) maxHeight=\(heightMax) maxGradient=\(gradientMax)")
        print("CITY_OCCUPANCY_SOURCE_PASS samples=\(oracle.volume.count) hit=\(yes) miss=\(no) realRailAABBFalse=210 dynamicRailHeight=261 poolClipped=56")
        print("CITY_STOCK_WALL_GEOMETRY_PASS samples=\(oracle.wall.count) hit=\(hit) miss=\(miss) actualRounded=\(rounded) maxProjection=\(maxProjected) maxVertical=\(maxVertical); source single collider fixed altitude only, no impulses")
    }
    static func ownership(_ archive:CityTileArchive)throws {
        for scope in [CityContactScope.prototype,.ridge,.online,.propPlacement] {
            try contactError(.unsupportedScope,"scope \(scope)"){_=try CityContactOwner(archive:archive,scope:scope)}
        }
        let owner=try CityContactOwner(archive:archive,capacity:2),first=owner.begin()
        try contactError(.inactiveOwner,"query before admission"){_=try owner.floor(x:0,z:127,altitude:0,lease:first)}
        guard let a=try owner.admit([188,189],lease:first)else{throw Failure("admit initial world")}
        let spawn=try owner.floor(x:0,z:127,altitude:0,lease:first)
        try require(spawn==CityFloorSupport(y:0,gx:0,gz:0,kind:.terrain),"actual orbital spawn floor")
        try tileError(.unavailableTile,"unadmitted pool"){_=try owner.floor(x:-52,z:76,altitude:0,lease:first)}
        try tileError(.unavailableTile,"unadmitted north terrain seam"){_=try owner.floor(x:6,z:120,altitude:0,lease:first)}
        guard let b=try owner.admit([171,189],lease:first)else{throw Failure("admit seam")}
        let north=try owner.floor(x:6,z:119.9,altitude:0,lease:first),south=try owner.floor(x:6,z:120.1,altitude:0,lease:first)
        let again=try owner.floor(x:6,z:119.9,altitude:0,lease:first)
        try require(!owner.accepts(a) && owner.accepts(b) && north==again && south.y.isFinite,"cross/re-cross source seam")
        try contactError(.invalidInput,"nonfinite altitude"){_=try owner.floor(x:0,z:127,altitude:.nan,lease:first)}
        try contactError(.invalidInput,"negative volume margin"){_=try owner.insideSolid(x:0,y:0,z:127,margin:-1,lease:first)}
        try contactError(.invalidInput,"margin outside source apron"){_=try owner.insideSolid(x:0,y:0,z:127,margin:5.1,lease:first)}
        try contactError(.invalidInput,"invalid azimuth"){_=try owner.stockWallContact(serial:1330,x:60,z:218,altitude:0,azimuth:.infinity,lease:first)}
        try contactError(.invalidSourceCollider,"untrusted external collider ID"){_=try owner.stockWallContact(serial:999999,x:60,z:218,altitude:0,azimuth:0,lease:first)}
        let next=owner.begin()
        try contactError(.inactiveOwner,"old owner floor"){_=try owner.floor(x:0,z:127,altitude:0,lease:first)}
        try contactError(.inactiveOwner,"old owner occupancy"){_=try owner.insideSolid(x:60,y:0,z:218,lease:first)}
        try contactError(.inactiveOwner,"old owner wall"){_=try owner.stockWallContact(serial:1330,x:60,z:218,altitude:0,azimuth:0,lease:first)}
        try require(!owner.retire(first),"stale retire")
        guard let c=try owner.admit([188,189],lease:next)else{throw Failure("reenter world")}
        let reentered=try owner.floor(x:0,z:127,altitude:0,lease:next)
        try require(reentered==spawn && owner.accepts(c) && owner.retire(next),"reentry same source floor")
        try contactError(.inactiveOwner,"retired floor source"){_=try owner.floor(x:0,z:127,altitude:0,lease:next)}
        print("CITY_CONTACT_SCOPE_PASS staleOwner=true missingTile=true unsupportedModes=4 invalidInputs=true reenter=true")
    }
    static func main()throws {
        let args=CommandLine.arguments
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1]))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        try source(archive,oracle);try ownership(archive)
    }
}
