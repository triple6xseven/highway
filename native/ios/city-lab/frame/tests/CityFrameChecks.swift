import Foundation

private struct Failure:Error {let message:String}
private func check(_ ok:@autoclosure ()->Bool,_ message:String)throws {if !ok(){throw Failure(message:message)}}
private func refused<T>(_ label:String,_ body:()throws->T)throws {
    do {_=try body()}catch{return};throw Failure(message:"unexpected admission: "+label)
}
private func unwrap<T>(_ value:T?,_ label:String)throws->T {
    guard let value else{throw Failure(message:"missing: "+label)};return value
}
private struct Witness:Decodable {
    struct Pose:Decodable { struct Matrix:Decodable {let id:Int,words:[UInt32]};let x,z:Double;let matrices:[Matrix] }
    struct Palm:Decodable {let id,owner:Int;let x,y,z,angle,scale:Double}
    let palms:[Palm],poses:[Pose]
}
private func mutateObject(_ data:Data,_ change:(inout [String:Any])->Void)throws->Data {
    var o=try JSONSerialization.jsonObject(with:data) as! [String:Any]
    change(&o);return try JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
}
private func mutatePalm(_ bytes:Data,_ change:(inout [String:Any])->Void)throws->Data {
    try mutateObject(bytes){o in
        var assets=o["assets"] as! [[String:Any]]
        let i=assets.firstIndex(where:{$0["id"] as? String=="city.foliage.palm"})!
        change(&assets[i]);o["assets"]=assets
    }
}
@main
struct CityFrameChecks {
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        guard args.count==4 else{throw Failure(message:"expected world, catalog and Palm witness")}
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1])),catalog=try Data(contentsOf:URL(fileURLWithPath:args[2])),
            fixture=try Data(contentsOf:URL(fileURLWithPath:args[3]))
        let w=try JSONDecoder().decode(Witness.self,from:fixture)
        let binder=try CityFrameBinding(archive:archive,placementWitness:fixture)
        let cache=binder.worldCache,lease=cache.begin(),visual=try binder.installVisualDescriptor(catalog)
        let all=try unwrap(cache.admit([189,170,188,171],lease:lease),"full admission")
        func pose(_ x:Double=0,_ z:Double=127,_ tick:UInt64=0)->CityFramePose {.init(tick:tick,x:x,y:0,z:z,heading:0)}
        let empty=try unwrap(binder.frame(window:all,generation:visual,pose:pose(),visibleProjectedPixels:[:]),"all culled")
        let keys=empty.physicalPalms.map(\.id),ids=keys.map(\.sourceID)
        let expected=[6559,6562,6564,6567,6570,6574,6597,6600,6602,6605,6608,6612]
        try check(ids.sorted()==expected && Set(keys).count==12 && empty.visiblePalms.isEmpty,"ownership / full cull")
        try check(keys.allSatisfy{$0.sourceRevision==CityTileGrid.sourceRevision && $0.cityVersion==4 && $0.kind == .street},"stable ID namespace")
        for p in w.palms {
            let original=try unwrap(empty.physicalPalms.first(where:{$0.id.sourceID==p.id}),"source placement")
            try check(original.ownerTile==p.owner && original.collider.x==p.x && original.collider.y==p.y && original.collider.z==p.z && original.sourceAngle==p.angle && original.sourceScale==p.scale,"canonical transform available without rendering or deriving scale from collider")
        }
        let visibility=Dictionary(uniqueKeysWithValues:keys.map{($0,100.0)})
        var matrixTotal=0
        for (i,p) in w.poses.enumerated() {
            let f=try unwrap(binder.frame(window:all,generation:visual,pose:pose(p.x,p.z,UInt64(i)),visibleProjectedPixels:visibility),"pose witness")
            try check(f.physicalPalms==empty.physicalPalms && f.visiblePalms.count==12 && f.pose.tick==UInt64(i),"stable identity over seam and torus")
            let byID=Dictionary(uniqueKeysWithValues:f.visiblePalms.map{($0.id.sourceID,$0)})
            for m in p.matrices {
                let m2=try unwrap(byID[m.id],"matrix identity")
                try check(m2.modelMatrix.map(\.bitPattern)==m.words,"matrix words \(m.id) at pose \(i)")
                try check(m2.resource.assetID=="city.foliage.palm" && m2.resource.lodID=="authored" && m2.requiresImport && m2.declaredGeometryBytes==77188,"authored resource metadata, no decoder claim")
                matrixTotal+=1
            }
            try check(Set(f.visiblePalms.map(\.resource)).count==1,"one shared asset/LOD key, not one payload per placement")
        }
        try check(matrixTotal==84,"source matrix witness count")
        let full=try unwrap(binder.frame(window:all,generation:visual,pose:pose(),visibleProjectedPixels:visibility),"snapshot")
        let physicalIDs=Set(full.physicalPalms.map{ $0.collider.id })
        let contactOnly=[7961,7964,7965]
        let contactUnion=try Set(all.tileIDs.flatMap{try all.tile($0).contactBins.flatMap{$0}})
        try check(contactOnly.allSatisfy(contactUnion.contains) && contactOnly.allSatisfy{!physicalIDs.contains($0)},"contact-only bin evidence is not a placement")
        var consumed=0
        _=binder.withAcceptedFrame(full){_ in consumed+=1}
        try check(consumed==1,"accepted immutable callback")
        try refused("failed window replacement") {try cache.admit([170,189,999],lease:lease)}
        try check(binder.accepts(full),"failed admission leaves prior snapshot live")
        let left=try unwrap(cache.admit([188,170],lease:lease),"left region")
        try check(!binder.accepts(full),"old tile revision retired")
        let oldFrame=try binder.frame(window:all,generation:visual,pose:pose(.nan),visibleProjectedPixels:visibility)
        try check(oldFrame==nil,"stale tile checked before new data")
        _=binder.withAcceptedFrame(full){_ in consumed+=1}
        try check(consumed==1,"stale frame never consumed")
        let leftRows=try unwrap(binder.frame(window:left,generation:visual,pose:pose(-0.1,120),visibleProjectedPixels:[:]),"left only")
        try check(leftRows.physicalPalms.count==6 && leftRows.physicalPalms==full.physicalPalms.filter{[170,188].contains($0.ownerTile)},"eviction preserves owning physical evidence")
        try refused("visibility mentions now-unowned tile") {try binder.frame(window:left,generation:visual,pose:pose(-0.1,120),visibleProjectedPixels:visibility)}
        try refused("pose outside admitted window") {try binder.frame(window:left,generation:visual,pose:pose(0.1,120),visibleProjectedPixels:[:])}
        let back=try unwrap(cache.admit([170,171,188,189],lease:lease),"reenter")
        let returned=try unwrap(binder.frame(window:back,generation:visual,pose:pose(),visibleProjectedPixels:visibility),"reenter frame")
        try check(!binder.accepts(leftRows) && !binder.accepts(full) && returned.physicalPalms==full.physicalPalms,"eviction/reentry retains stable storage keys but old revisions cannot revive")
        try check(returned.visiblePalms.map(\.resource)==full.visiblePalms.map(\.resource) && returned.visiblePalms.map(\.modelMatrix)==full.visiblePalms.map(\.modelMatrix),"asset cache key and pose survive world eviction")
        let repeated=try unwrap(cache.admit([189,188,171,170],lease:lease),"same resident set")
        try check(repeated.revision==back.revision && binder.accepts(returned),"reordered same window is not a new revision")
        try check(full.world.tileIDs==[170,171,188,189] && full.physicalPalms.count==12,"retained old value remains immutable")
        try refused("invalid projected size") {try binder.frame(window:back,generation:visual,pose:pose(),visibleProjectedPixels:[keys[0]:.infinity])}
        // Metadata-only hypothetical detailed authored tier: no GPU or
        // geometry admission claim. Preserve logical asset/collider/root.
        let futurePayloadCatalog=try mutateObject(catalog){ o in
            var artifacts=o["artifacts"] as! [[String:Any]]
            let i=artifacts.firstIndex(where:{$0["id"] as? String=="islands.blender-glb"})!
            artifacts[i]["sha256"]=String(repeating:"b",count:64);o["artifacts"]=artifacts
        }
        let detailed=try mutatePalm(futurePayloadCatalog){ a in
            var source=a["source"] as! [String:Any];source["revision"]=String(repeating:"a",count:40);a["source"]=source
            var lods=a["lods"] as! [[String:Any]],high=lods[0]
            high["id"]="future-detail";high["minProjectedPixels"]=200
            var meshes=high["meshes"] as! [[String:Any]]
            meshes[0]["vertexCount"]=1_000_000;meshes[0]["indexCount"]=3_000_000;meshes[0]["indexBytes"]=4
            high["meshes"]=meshes;high["budget"]=["geometryBytes":32_000_000,"textureBytes":0]
            let bounds:[String:[Double]]=["min":[-10,0,-10],"max":[10,20,10]]
            meshes[0]["restBounds"]=bounds;high["meshes"]=meshes;high["restBounds"]=bounds;a["restBounds"]=bounds
            lods.insert(high,at:0);a["lods"]=lods
        }
        let upgraded=try binder.installVisualDescriptor(detailed)
        let stale=try binder.frame(window:back,generation:visual,pose:pose(),visibleProjectedPixels:visibility)
        try check(upgraded != visual && stale==nil && !binder.accepts(returned),"stale visual generation rejected")
        let mixed=Dictionary(uniqueKeysWithValues:keys.enumerated().map{($0.element,$0.offset.isMultiple(of:2) ? 250.0:100.0)})
        let revised=try unwrap(binder.frame(window:back,generation:upgraded,pose:pose(),visibleProjectedPixels:mixed),"mixed LOD")
        try check(revised.physicalPalms==full.physicalPalms && revised.visiblePalms.map(\.modelMatrix)==full.visiblePalms.map(\.modelMatrix),"million-vertex visual tier cannot change world transform or physical metadata")
        try check(Set(revised.visiblePalms.map(\.resource)).count==2 && revised.visiblePalms.filter{$0.declaredGeometryBytes==32_000_000}.count==6,"distinct shared LOD resource keys")
        try check(revised.visiblePalms.allSatisfy{$0.resource.payloadSHA256==[String(repeating:"b",count:64)]} && full.visiblePalms.allSatisfy{$0.resource.payloadSHA256 != [String(repeating:"b",count:64)]},"visual payload revision changes resource key, not world identity")
        try check(returned.visiblePalms.allSatisfy{$0.declaredGeometryBytes==77188},"prior visual value unchanged")
        let invisible=try unwrap(binder.frame(window:back,generation:upgraded,pose:pose(),visibleProjectedPixels:[:]),"culled with detailed pack")
        try check(invisible.physicalPalms==revised.physicalPalms && invisible.visiblePalms.isEmpty,"cull all cannot change physical evidence")
        let badCollision=try mutatePalm(detailed){$0["collision"]=["mode":"none"]}
        let badReference=try mutatePalm(detailed){$0["collision"]=["mode":"external","reference":"city.wrong.palm"]}
        let badPivot=try mutatePalm(detailed){$0["pivots"]=[["id":"root","position":[1,0,0]]]}
        for (label,bad) in [("collision removed",badCollision),("collision replaced",badReference),("shifted pivot",badPivot)] {
            try refused(label){try binder.installVisualDescriptor(bad)}
            try check(binder.accepts(revised),"failed asset replacement is atomic")
        }
        for (label,change) in [
            ("duplicate row",{(rows:inout [[String:Any]]) in rows[1]=rows[0]}),
            ("contact-only occurrence",{(rows:inout [[String:Any]]) in rows[0]["id"]=7961}),
            ("wrong owner",{(rows:inout [[String:Any]]) in rows[0]["owner"]=171}),
            ("incorrect source scale",{(rows:inout [[String:Any]]) in rows[0]["scale"]=1.5})] {
            let bad=try mutateObject(fixture){o in var rows=o["palms"] as! [[String:Any]];change(&rows);o["palms"]=rows}
            try refused(label){try CityFrameBinding(archive:archive,placementWitness:bad)}
        }
        let foreign=try CityFrameBinding(archive:archive,placementWitness:fixture)
        try check(!foreign.accepts(revised),"different cache/descriptor owner cannot consume")
        try check(cache.retire(lease) && !binder.accepts(revised),"explicit retirement invalidates render snapshot")
        let newLease=cache.begin(),after=try unwrap(cache.admit([170,171,188,189],lease:newLease),"resume/reenter")
        try check(after.revision==all.revision && !binder.accepts(full) && !binder.accepts(revised),"old lease rejected even at reused revision number")
        let staleAdmit=try cache.admit([999],lease:lease)
        try check(staleAdmit==nil,"stale request rejected before invalid tile")
        let resumed=try unwrap(binder.frame(window:after,generation:upgraded,pose:pose(),visibleProjectedPixels:mixed),"new owner same committed state witness")
        try check(resumed.physicalPalms==revised.physicalPalms && resumed.visiblePalms.map(\.modelMatrix)==revised.visiblePalms.map(\.modelMatrix),"same source identities and transform on resumed lease")
        print("CITY_FRAME_HOST_PASS source=\(CityTileGrid.sourceRevision) palms=12 exactFloat32Matrices=\(matrixTotal) poses=\(w.poses.count) contactOnlyRejected=3 detailedMetadataVertices=1000000 assetSwap=atomic worldLease=retire-reenter storageIdentity=stable")
    }
}
