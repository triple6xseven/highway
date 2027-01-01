import Foundation
@main @MainActor enum ProfiledRockCameraFloor {
    typealias O=ProfiledRockOracle
    static func require(_ yes:Bool,_ what:@autoclosure ()->String){O.require(yes,what())}
    static func main()throws {
        let a=CommandLine.arguments;require(a.count==5,"actual visual root, height directory, collision directory, split original oracle")
        let root=URL(fileURLWithPath:a[1]),height=URL(fileURLWithPath:a[2]),collision=URL(fileURLWithPath:a[3]),oracle=URL(fileURLWithPath:a[4])
        let entries=try O.entries(oracle),o=try O.meta(oracle,entries),composed=root.appendingPathComponent("CityComposedVisualAssetsV1")
        let terrain=try CityTerrainVisualResource.load(contextRoot:composed.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:composed.appendingPathComponent("CityPracticeAssets"))
        let pack=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:pack)
        let h=try CityFullHeightStore(fileURL:height.appendingPathComponent("height.bin"),manifestURL:height.appendingPathComponent("height.json"))
        let sampler=try CityFullGroundSampler(store:h,bendsURL:height.appendingPathComponent("bends.bin"))
        let store=try CityFullCollisionStore(fileURL:collision.appendingPathComponent("collision.bin"),manifestURL:collision.appendingPathComponent("collision.json"))
        var rocks=[Int:CityProfiledRockContact]()
        for p in CityProfiledRockProof.records {let owner=try store.verifiedTile(p.owner);rocks[p.serial]=try CityProfiledRockContact(source:owner,serial:p.serial)}
        var cameraMax=0.0,floorMax=0.0,numeric=0,cameras=0,limit=0,clear=0,other=0,selected=0,floorCount=0,peak=0
        // The current immutable camera world already implements profiles and
        // spur ray clipping. Use it unchanged, with the original full pack.
        try O.visit(O.Ray.self,root:oracle,key:"camera",entries:entries){r in
            let ray=CityChaseRay(x:r.x,z:r.z,sn:r.sn,cs:r.cs,y:r.y,rise:r.rise,length:r.length)
            let result=try world.boom(ray,shelters:.init()),midpoint=try CityTileGrid.owner(r.x-r.sn*r.length*0.5,r.z+r.cs*r.length*0.5),error=abs(result.allowed-r.full)
            require(result.midpointTile==midpoint&&result.ray==ray&&result.nearby==o.masks[midpoint].nearby&&error<=2e-12,"actual full original camera \(cameras) serial \(r.serial): \(error)")
            cameraMax=max(cameraMax,error);numeric+=1;cameras+=1
            if result.allowed<r.length{limit+=1}else{clear+=1}
            if r.one != r.full{other+=1}
        }
        // Independent real authenticated native source terrain obtained under
        // bounded four-owner read lease; compose only the original crown
        // selection. Never substitute selected top for a different source
        // floor owner. Here every isolated result equals original full result.
        try O.visit(O.Floor.self,root:oracle,key:"floors",entries:entries){r in
            require(r.fullMatches,"source full-floor differs")
            try sampler.prepare(x:r.x,z:r.z);peak=max(peak,h.residentIDs.count)
            let base=try sampler.sample(x:r.x,z:r.z)
            let rock=try rocks[r.serial]!.floor(x:r.x,z:r.z,altitude:r.altitude,priorY:base.height)
            require((rock != nil)==r.selected,"actual native prior changes crown support \(floorCount)")
            if r.selected{selected+=1}
            for (p,q) in zip([base.height,rock ?? base.height,rock != nil ? 0.0:base.gx,rock != nil ? 0.0:base.gz],[r.prior,r.y,r.gx,r.gz]){
                let error=abs(p-q);require(error<=2e-12,"actual native plus source crown floor \(floorCount) serial \(r.serial): \(p), \(q) \(error)");floorMax=max(floorMax,error);numeric+=1
            }
            floorCount+=1
        }
        require(cameras==29700&&other==36&&limit>0&&clear>0&&floorCount==44550&&selected==o.counts.rockFloor&&peak<=4,"actual camera/height coverage")
        h.retire();require(h.residentIDs.isEmpty,"height store retired")
        print("PROFILED_ROCK_CURRENT_CAMERA_FLOOR_PASS fullCamera=\(cameras) limited=\(limit) clear=\(clear) otherOriginalSolidCases=\(other) fullFloorQueries=\(floorCount) crownSupport=\(selected) numeric=\(numeric) cameraMax=\(cameraMax) floorMax=\(floorMax) peakHeightOwners=\(peak) actualCameraResource=true actualHeightSource=true liveAdmission=false")
    }
}
