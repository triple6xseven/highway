import Foundation
@main @MainActor enum CameraFloorChecks {
    struct Ray:Decodable{let serial,owner:Int,x,z,sn,cs,y,rise,length,one,full:Double}
    struct Floor:Decodable{let serial,owner:Int,x,z,altitude,prior,y,gx,gz:Double,selected,fullMatches:Bool,kind:String}
    struct Mask:Decodable{let id:Int,nearby:[Int]}
    struct Oracle:Decodable{let camera:[Ray],floors:[Floor],masks:[Mask]}
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==5,"actual visual root, height directory, collision directory, original oracle")
        let root=URL(fileURLWithPath:a[1]),height=URL(fileURLWithPath:a[2]),collision=URL(fileURLWithPath:a[3])
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let composed=root.appendingPathComponent("CityComposedVisualAssetsV1")
        let terrain=try CityTerrainVisualResource.load(contextRoot:composed.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:composed.appendingPathComponent("CityPracticeAssets"))
        let pack=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let actual=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:pack)
        let h=try CityFullHeightStore(fileURL:height.appendingPathComponent("height.bin"),manifestURL:height.appendingPathComponent("height.json"))
        let sampler=try CityFullGroundSampler(store:h,bendsURL:height.appendingPathComponent("bends.bin"))
        let store=try CityFullCollisionStore(fileURL:collision.appendingPathComponent("collision.bin"),manifestURL:collision.appendingPathComponent("collision.json"))
        var rocks=[Int:CityNullProfileRockContact]()
        for proof in CityNullRockProof.records{
            let t=try store.verifiedTile(proof.owner)
            rocks[proof.serial]=try CityNullProfileRockContact(source:t,serial:proof.serial)
        }
        var maximum=0.0,baseMax=0.0,numeric=0,limit=0,clear=0,other=0,selected=0
        for (i,r) in o.camera.enumerated(){
            let ray=CityChaseRay(x:r.x,z:r.z,sn:r.sn,cs:r.cs,y:r.y,rise:r.rise,length:r.length)
            let result=try actual.boom(ray,shelters:.init())
            let midpoint=try CityTileGrid.owner(r.x-r.sn*r.length*0.5,r.z+r.cs*r.length*0.5)
            let error=abs(result.allowed-r.full)
            require(result.midpointTile==midpoint&&result.ray==ray&&result.nearby==o.masks[midpoint].nearby&&error<=2e-12,"actual full current camera \(i) serial \(r.serial) \(error)")
            maximum=max(maximum,error);numeric+=1
            if result.allowed<r.length{limit+=1}else{clear+=1}
            if r.one != r.full{other+=1}
        }
        require(o.camera.count==9990&&other==6&&limit>0&&clear>0,"full camera original actual coverage")
        // Actual authenticated native sampler supplies prior floor and all
        // four independent gradient positions. Exact null rock selector
        // then composes the original floor decision (sampled full source
        // equals isolated source for these 2,960 probes).
        for (i,r) in o.floors.enumerated(){
            require(r.fullMatches,"full original source floor differs")
            try sampler.prepare(x:r.x,z:r.z)
            let base=try sampler.sample(x:r.x,z:r.z)
            let selectedRock=try rocks[r.serial]!.floor(x:r.x,z:r.z,altitude:r.altitude,priorY:base.height)
            require((selectedRock != nil)==r.selected,"actual native prior floor changes source selection")
            if r.selected{selected+=1}
            let values:[Double]=[base.height,selectedRock ?? base.height,selectedRock != nil ? 0.0:base.gx,selectedRock != nil ? 0.0:base.gz]
            for (p,q) in zip(values,[r.prior,r.y,r.gx,r.gz]){
                let e=abs(p-q);require(e<=2e-12,"composed native ground+rock exact source floor \(i) \(e)");baseMax=max(baseMax,e);numeric+=1
            }
        }
        require(o.floors.count==2960&&selected==354&&h.residentIDs.count<=4,"all actual height owner floor probes")
        h.retire();require(h.residentIDs.isEmpty,"height store retired")
        print("NULL_ROCK_CURRENT_CAMERA_FLOOR_PASS fullCamera=\(o.camera.count) limited=\(limit) clear=\(clear) otherOriginalSolidCases=\(other) fullFloorQueries=\(o.floors.count) rockTop=\(selected) numeric=\(numeric) cameraMax=\(maximum) floorMax=\(baseMax) actualCameraResource=true actualHeightSource=true liveAdmission=false")
    }
}
